"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createUser, currentUserId, forgetThisBrowser, issueKey, restoreWithPhrase, SEAL_COOKIE, showSealOnce } from "@/lib/auth";
import { cityByCode } from "@/lib/cities";
import { getDb } from "@/lib/db";
import { cleanMessage } from "@/lib/game";
import * as world from "@/lib/world";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function back(note: string, extra = ""): never {
  redirect(`/?nota=${encodeURIComponent(note)}${extra}`);
}

async function myLoft() {
  const userId = await currentUserId();
  if (!userId) redirect("/");
  const db = await getDb();
  const loft = await world.loftOfUser(db, userId);
  if (!loft) redirect("/");
  return { db, loft };
}

/** Runs a game step and turns rule errors into a note on the loft screen. */
async function play(step: () => Promise<string | void>) {
  let note: string | void;
  try {
    note = await step();
  } catch (err) {
    if (err instanceof world.GameError) back(err.message);
    throw err;
  }
  back(note || "");
}

export async function createLoftAction(form: FormData) {
  if (await currentUserId()) redirect("/");
  const name = str(form, "name").slice(0, 40) || "Palomar sin nombre";
  const city = cityByCode(str(form, "city"));
  if (!city) redirect("/?nota=" + encodeURIComponent("Elige una ciudad."));
  const gift = str(form, "gift");

  const db = await getDb();
  const { userId, phrase } = await createUser(db);
  const loft = await world.createLoft(db, userId, name, city);
  await issueKey(db, userId);
  await showSealOnce(phrase);

  if (gift) {
    try {
      await world.claimGift(db, loft, gift);
    } catch (err) {
      if (!(err instanceof world.GameError)) throw err;
    }
  }
  redirect("/");
}

export async function dismissSealAction() {
  (await cookies()).delete(SEAL_COOKIE);
  redirect("/");
}

export async function restoreAction(form: FormData) {
  const result = await restoreWithPhrase(str(form, "phrase"));
  if (result === "ok") redirect("/?nota=" + encodeURIComponent("Bienvenido de vuelta a tu palomar."));
  redirect(`/restaurar?e=${result}`);
}

export async function forgetAction() {
  await forgetThisBrowser();
  redirect("/");
}

export async function sendAction(form: FormData) {
  const { db, loft } = await myLoft();
  await play(async () => {
    const { homeName } = await world.sendPigeon(db, loft, str(form, "pigeon"), cleanMessage(form.get("message")));
    return `La soltaste. Vuela hacia ${homeName}.`;
  });
}

export async function careAction(form: FormData) {
  const { db, loft } = await myLoft();
  await play(async () => {
    const r = await world.careForStray(db, loft, str(form, "pigeon"));
    return r === "adopted" ? "Ya no recuerda su antiguo hogar. Ahora es tuya." : "Comió y bebió. Te mira un poco menos asustada.";
  });
}

export async function giftAction(form: FormData) {
  const { db, loft } = await myLoft();
  let code: string;
  try {
    code = await world.makeGift(db, loft, str(form, "pigeon"));
  } catch (err) {
    if (err instanceof world.GameError) back(err.message);
    throw err;
  }
  redirect(`/?regalo=${code}`);
}

export async function cancelGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  await play(async () => {
    await world.cancelGift(db, loft, str(form, "code"));
    return "La paloma volvió a su nido.";
  });
}

export async function claimGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  await play(async () => {
    await world.claimGift(db, loft, str(form, "code"));
    return "Recibiste una paloma. Ya puedes escribirle a su palomar.";
  });
}

export async function readAction(form: FormData) {
  const { db, loft } = await myLoft();
  await world.markRead(db, loft, str(form, "letter"));
  redirect("/");
}
