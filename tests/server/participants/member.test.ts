import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { withTx } from "../../../lib/server/db";
import { insertMemberUnique } from "../../../lib/server/participants/member";

async function newFamily(): Promise<string> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  return fam!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("insertMemberUnique", () => {
  it("should insert a new member and return its id", async () => {
    const familyId = await newFamily();
    const result = await withTx((tx) => insertMemberUnique(tx, familyId, "Tia Lu"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rows = await queryTestDb(`select 1 from members where id = '${result.id}'`);
    expect(rows).toHaveLength(1);
  });

  it("should return name_taken for a duplicate without poisoning the transaction", async () => {
    const familyId = await newFamily();
    await withTx((tx) => insertMemberUnique(tx, familyId, "Tia Lu"));

    // Mesmo nome numa transação nova; depois da colisão a transação segue
    // utilizável (um insert válido logo em seguida tem que funcionar).
    const result = await withTx(async (tx) => {
      const dup = await insertMemberUnique(tx, familyId, "Tia Lu");
      expect(dup).toEqual({ ok: false, reason: "name_taken" });
      // A transação não ficou abortada: outro nome entra normalmente.
      return insertMemberUnique(tx, familyId, "Vô Zé");
    });
    expect(result.ok).toBe(true);

    const names = await queryTestDb<{ name: string }>(
      `select name from members where family_id = '${familyId}' order by name`,
    );
    expect(names.map((n) => n.name)).toEqual(["Tia Lu", "Vô Zé"]);
  });
});
