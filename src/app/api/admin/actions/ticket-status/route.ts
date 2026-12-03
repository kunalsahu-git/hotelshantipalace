import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { maintenanceTickets, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { handle, json, notFound, readJson } from '@/server/http';

const input = z.object({ ticketId: z.string().min(1), status: z.enum(['open', 'in_progress', 'resolved']) });

/** Move a maintenance ticket along. Resolving it frees the room if it was still in maintenance. */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const { ticketId, status } = input.parse(await readJson(req));

  await db.transaction(async (tx) => {
    const [ticket] = await tx
      .update(maintenanceTickets)
      .set(status === 'resolved' ? { status, resolvedAt: new Date(), resolvedBy: session.user.name } : { status })
      .where(eq(maintenanceTickets.id, ticketId))
      .returning();
    if (!ticket) throw notFound('Ticket not found');

    if (status === 'resolved' && ticket.roomId) {
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, ticket.roomId)).for('update');
      if (room?.status === 'maintenance') {
        await tx.update(rooms).set({ status: 'available', housekeepingStatus: 'dirty' }).where(eq(rooms.id, room.id));
      }
    }
  });

  return json({ ok: true });
});
