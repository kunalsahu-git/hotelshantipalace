import { and, eq, ne } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { maintenanceTickets, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { handle, json, notFound, readJson } from '@/server/http';

const input = z.object({ ticketId: z.string().min(1), status: z.enum(['open', 'in_progress', 'resolved']) });

/**
 * Move a maintenance ticket along. Resolving it frees the room (to "dirty", ready for cleaning) only
 * if the room is still in maintenance and no other open / in-progress ticket remains for it.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const { ticketId, status } = input.parse(await readJson(req));

  const roomFreed = await db.transaction(async (tx) => {
    const [ticket] = await tx
      .update(maintenanceTickets)
      .set(status === 'resolved' ? { status, resolvedAt: new Date(), resolvedBy: session.user.name } : { status })
      .where(eq(maintenanceTickets.id, ticketId))
      .returning();
    if (!ticket) throw notFound('Ticket not found');

    if (status === 'resolved' && ticket.roomId) {
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, ticket.roomId)).for('update');
      if (room?.status === 'maintenance') {
        const [stillOpen] = await tx
          .select({ id: maintenanceTickets.id })
          .from(maintenanceTickets)
          .where(
            and(
              eq(maintenanceTickets.roomId, room.id),
              ne(maintenanceTickets.id, ticket.id),
              ne(maintenanceTickets.status, 'resolved')
            )
          )
          .limit(1);
        if (!stillOpen) {
          await tx.update(rooms).set({ status: 'dirty', housekeepingStatus: 'dirty' }).where(eq(rooms.id, room.id));
          return true;
        }
      }
    }
    return false;
  });

  return json({ ok: true, roomFreed });
});
