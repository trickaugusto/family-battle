import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { switchPerson } from "../../../lib/server/identity/switch";

async function seedDevice(authUid: string): Promise<string> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code) values ('${fam!.id}', 'ev', '${newCode()}') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${m!.id}', 'cook') returning id`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id) values ('${authUid}', '${ev!.id}', '${p!.id}')`,
  );
  return ev!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("switchPerson", () => {
  it("should unbind only the current device on switch", async () => {
    const a = "11111111-1111-1111-1111-111111111111";
    const b = "22222222-2222-2222-2222-222222222222";
    await seedDevice(a);
    await seedDevice(b);

    await switchPerson(a);

    const left = await queryTestDb<{ auth_uid: string }>(
      `select auth_uid from devices order by auth_uid`,
    );
    expect(left.map((r) => r.auth_uid)).toEqual([b]);
  });
});
