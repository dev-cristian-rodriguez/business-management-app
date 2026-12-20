import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { memberSchema } from "@/lib/validators";
import { hashPassword, requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

/** Add a team member. Existing account → just linked; new email → account created with the given password. */
export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageTeam);
  const input = memberSchema.parse(await readJson(req));
  let user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    if (!input.name || !input.password) throw new AppError("team.newMemberNeedsDetails");
    user = await prisma.user.create({ data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password), mustChangePassword: true, activeBusinessId: ctx.business.id } });
  }
  const exists = await prisma.membership.findUnique({ where: { userId_businessId: { userId: user.id, businessId: ctx.business.id } } });
  if (exists) throw new AppError("team.alreadyMember", 409);
  const member = await prisma.$transaction(async (tx) => {
    const m = await tx.membership.create({ data: { userId: user.id, businessId: ctx.business.id, role: input.role } });
    await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "member.add", m.id, { name: user.name, email: user.email, role: m.role });
    return m;
  });
  return ok(member, 201);
});
