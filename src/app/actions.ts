"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createUser, currentUserId, forgetThisBrowser, issueKey, restoreWithPhrase, SEAL_COOKIE, showSealOnce } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cleanMessage } from "@/lib/game";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { getDict } from "@/lib/locale";
import { getCity } from "@/lib/places";
import * as world from "@/lib/world";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function back(note: string): never {
  redirect(note ? `/?nota=${encodeURIComponent(note)}` : "/");
}

async function myLoft() {
  const userId = await currentUserId();
  if (!userId) redirect("/");
  const db = await getDb();
  const loft = await world.loftOfUser(db, userId);
  if (!loft) redirect("/");
  return { db, loft };
}

/** Runs a game step and turns rule errors into a translated note on the loft screen. */
async function play(step: () => Promise<string | void>) {
  const { t } = await getDict();
  let note: string | void;
  try {
    note = await step();
  } catch (err) {
    if (err instanceof world.GameError) back(t.err[err.key]);
    throw err;
  }
  back(note || "");
}

export async function setLocaleAction(form: FormData) {
  const locale = str(form, "locale");
  if (isLocale(locale)) {
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 400 * 24 * 60 * 60 });
  }
  // Stay on the same page when possible.
  const referer = (await headers()).get("referer");
  const path = referer ? new URL(referer).pathname + new URL(referer).search : "/";
  redirect(path.startsWith("/") ? path : "/");
}

export async function createLoftAction(form: FormData) {
  if (await currentUserId()) redirect("/");
  const { t, locale } = await getDict();
  const name = str(form, "name").slice(0, 40) || t.untitledLoft;
  const db = await getDb();
  const place = await getCity(db, str(form, "city"), locale);
  if (!place) back(t.note.pickCity);
  const city = { code: place.id, name: place.name, lat: place.lat, lon: place.lon };
  const gift = str(form, "gift");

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
  const { t } = await getDict();
  const result = await restoreWithPhrase(str(form, "phrase"));
  if (result === "ok") back(t.note.welcomeBack);
  redirect(`/restaurar?e=${result}`);
}

export async function forgetAction() {
  await forgetThisBrowser();
  redirect("/");
}

export async function sendAction(form: FormData) {
  const { db, loft } = await myLoft();
  const { t } = await getDict();
  await play(async () => {
    const { homeName, haunted } = await world.sendPigeon(db, loft, str(form, "pigeon"), cleanMessage(form.get("message")));
    return t.note.released(haunted ? t.hauntedName : homeName);
  });
}

export async function careAction(form: FormData) {
  const { db, loft } = await myLoft();
  const { t } = await getDict();
  await play(async () => {
    const r = await world.careForStray(db, loft, str(form, "pigeon"));
    return r === "adopted" ? t.note.adopted : t.note.cared;
  });
}

export async function giftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const { t } = await getDict();
  let code: string;
  try {
    code = await world.makeGift(db, loft, str(form, "pigeon"));
  } catch (err) {
    if (err instanceof world.GameError) back(t.err[err.key]);
    throw err;
  }
  redirect(`/?regalo=${code}`);
}

export async function cancelGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const { t } = await getDict();
  await play(async () => {
    await world.cancelGift(db, loft, str(form, "code"));
    return t.note.giftReturned;
  });
}

export async function claimGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const { t } = await getDict();
  await play(async () => {
    await world.claimGift(db, loft, str(form, "code"));
    return t.note.giftClaimed;
  });
}

export async function readAction(form: FormData) {
  const { db, loft } = await myLoft();
  await world.markRead(db, loft, str(form, "letter"));
  redirect("/");
}
