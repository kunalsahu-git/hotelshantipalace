import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { maintenanceTickets, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { handle, json, notFound, readJson } from '@/server/http';

const input = z.object({
  roomId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(''),
  priority: z.enum(['low', 'medium', 'high']),
  notes: z.string().trim().max(2000).optional(),
});

/** Raise a maintenance ticket and take the room out of service (unless a guest is in it). */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const data = input.parse(await readJson(req));

  const id = await db.transaction(async (tx) => {
    const [room] = await tx.select().from(rooms).where(eq(rooms.id, data.roomId)).for('update');
    if (!room) throw notFound('Room not found');

    const [ticket] = await tx
      .insert(maintenanceTickets)
      .values({
        roomId: room.id,
        roomNumber: room.roomNumber,
        title: data.title,
        description: data.description,
        priority: data.priority,
        notes: data.notes || null,
        status: 'open',
        raisedBy: session.user.name,
      })
      .returning({ id: maintenanceTickets.id });

    if (room.status !== 'occupied') {
      await tx.update(rooms).set({ status: 'maintenance' }).where(eq(rooms.id, room.id));
    }
    return ticket.id;
  });

  return json({ id }, { status: 201 });
});
