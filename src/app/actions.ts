"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  CREATE_LIMIT_PER_HOUR,
  createUser,
  currentUserId,
  forgetThisBrowser,
  issueKey,
  rateLimit,
  restoreWithPhrase,
  SEAL_COOKIE,
  showSealOnce,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cleanMessage } from "@/lib/game";
import { isLocale, LOCALE_COOKIE, type Dict, type ErrKey } from "@/lib/i18n";
import { getDict } from "@/lib/locale";
import { getCity } from "@/lib/places";
import * as world from "@/lib/world";

type NoteKey = keyof Dict["note"];

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Ids come from hidden fields anyone can edit: reject anything that is not a UUID before it reaches SQL. */
function uuid(f: FormData, k: string): string {
  const v = str(f, k, 40);
  if (!UUID.test(v)) back("invalid");
  return v;
}

/**
 * Notes travel as a key (?n=released), never as free text, so nobody can craft a link
 * that shows their own message inside the app.
 */
function back(key: NoteKey | ErrKey | ""): never {
  redirect(key ? `/?n=${key}` : "/");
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
async function play(step: () => Promise<NoteKey | void>) {
  let note: NoteKey | void;
  try {
    note = await step();
  } catch (err) {
    if (err instanceof world.GameError) back(err.key);
    throw err;
  }
  back(note || "");
}

/** Only same-site paths, never "//other.site" or "/\other.site". */
function safePath(referer: string | null): string {
  if (!referer) return "/";
  try {
    const u = new URL(referer);
    const path = u.pathname + u.search;
    return /^\/(?![/\\])/.test(path) ? path : "/";
  } catch {
    return "/";
  }
}

export async function setLocaleAction(form: FormData) {
  const locale = str(form, "locale", 5);
  if (isLocale(locale)) {
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 400 * 24 * 60 * 60 });
  }
  redirect(safePath((await headers()).get("referer")));
}

export async function createLoftAction(form: FormData) {
  if (await currentUserId()) redirect("/");
  const { t, locale } = await getDict();
  const name = cleanMessage(str(form, "name", 80)).slice(0, 40) || t.untitledLoft;
  const db = await getDb();
  const place = await getCity(db, str(form, "city", 12), locale);
  if (!place) back("pickCity");
  if (!(await rateLimit("create", CREATE_LIMIT_PER_HOUR, 60 * 60 * 1000))) back("tooMany");
  const city = { code: place.id, name: place.name, lat: place.lat, lon: place.lon };
  const gift = str(form, "gift", 40);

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
  const result = await restoreWithPhrase(str(form, "phrase", 300));
  if (result === "ok") back("welcomeBack");
  redirect(`/restaurar?e=${result}`);
}

export async function forgetAction() {
  await forgetThisBrowser();
  redirect("/");
}

export async function sendAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  await play(async () => {
    await world.sendPigeon(db, loft, pigeon, cleanMessage(form.get("message")));
    return "released";
  });
}

export async function fogAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  await play(async () => {
    await world.releaseToFog(db, loft, pigeon, cleanMessage(form.get("message")));
    return "fogReleased";
  });
}

/** Fields: pigeon (uuid), plumage, pattern, neck, scarf, ring. Values are checked against the allowlists. */
export async function paintAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  const raw = Object.fromEntries(["plumage", "pattern", "neck", "scarf", "ring"].map((k) => [k, str(form, k, 20)]));
  await play(async () => {
    await world.paintPigeon(db, loft, pigeon, raw);
    return "painted";
  });
}

/** Fields: pigeon (uuid), friend (loft uuid), message. */
export async function sendToFriendAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  const friend = uuid(form, "friend");
  await play(async () => {
    await world.sendToFriend(db, loft, pigeon, friend, cleanMessage(form.get("message")));
    return "sentToFriend";
  });
}

export async function careAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  await play(async () => ((await world.careForStray(db, loft, pigeon)) === "adopted" ? "adopted" : "cared"));
}

export async function giftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const pigeon = uuid(form, "pigeon");
  let code: string;
  try {
    code = await world.makeGift(db, loft, pigeon);
  } catch (err) {
    if (err instanceof world.GameError) back(err.key);
    throw err;
  }
  redirect(`/?regalo=${code}`);
}

export async function cancelGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const code = str(form, "code", 40);
  await play(async () => {
    await world.cancelGift(db, loft, code);
    return "giftReturned";
  });
}

export async function claimGiftAction(form: FormData) {
  const { db, loft } = await myLoft();
  const code = str(form, "code", 40);
  await play(async () => {
    await world.claimGift(db, loft, code);
    return "giftClaimed";
  });
}

export async function readAction(form: FormData) {
  const { db, loft } = await myLoft();
  await world.markRead(db, loft, uuid(form, "letter"));
  redirect("/");
}

export async function blockAction(form: FormData) {
  const { db, loft } = await myLoft();
  const letter = uuid(form, "letter");
  await play(async () => {
    await world.blockSender(db, loft, letter);
    return "blocked";
  });
}

export async function reportAction(form: FormData) {
  const { db, loft } = await myLoft();
  const letter = uuid(form, "letter");
  await play(async () => {
    await world.reportSender(db, loft, letter);
    return "reported";
  });
}

export async function unblockAction(form: FormData) {
  const { db, loft } = await myLoft();
  const blocked = uuid(form, "loft");
  await play(async () => {
    await world.unblock(db, loft, blocked);
    return "unblocked";
  });
}
