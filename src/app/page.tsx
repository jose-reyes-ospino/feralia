import { cookies, headers } from "next/headers";
import * as SunCalc from "suncalc";
import { dismissSealAction, forgetAction, unblockAction } from "./actions";
import { NewLoftForm, Title } from "./components";
import { AutoRefresh } from "./countdown";
import { HouseScene, type SceneLetter, type ScenePigeon } from "./house/house-scene";
import { currentUserId, SEAL_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ADOPT_CARE, isNight, MESSAGE_MAX, moonIndex, ring } from "@/lib/game";
import { HAUNTED_LETTER_KEY } from "@/lib/i18n";
import { getDict } from "@/lib/locale";
import { placesById } from "@/lib/places";
import { hatchEggs, loftOfUser, loftView, resolveDueFlights } from "@/lib/world";

export const dynamic = "force-dynamic";

const GIFT_CODE = /^[A-Za-z0-9_-]{12}$/;

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const { t, locale } = await getDict();
  const userId = await currentUserId();
  const db = await getDb();
  const loft = userId ? await loftOfUser(db, userId) : undefined;
  // Only known keys become text: a crafted ?n= cannot put its own words on the page.
  const nk = params.n ?? "";
  const note = Object.hasOwn(t.note, nk) ? t.note[nk as keyof typeof t.note] : Object.hasOwn(t.err, nk) ? t.err[nk as keyof typeof t.err] : "";

  if (!loft) {
    return (
      <div className="center">
        <Title t={t} />
        <p className="sub">{t.tagline}</p>
        {note && <div className="note">{note}</div>}
        <div className="panel tox">
          <div className="lbl">{t.openLoft}</div>
          <NewLoftForm t={t} locale={locale} />
        </div>
        <p className="muted" style={{ marginTop: 16 }}>
          {t.haveOne} <a href="/restaurar">{t.restoreLink}</a>.
        </p>
      </div>
    );
  }

  await resolveDueFlights(db);
  await hatchEggs(db, loft);
  const v = await loftView(db, loft);
  const seal = (await cookies()).get(SEAL_COOKIE)?.value;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
  const now = new Date();
  const moon = t.moon[moonIndex(SunCalc.getMoonIllumination(now).phase)];
  const night = isNight(loft.lon, now);

  const cityIds = [
    loft.city,
    ...[...v.lofts.values()].map((l) => l.city),
    ...v.outgoing.map((o) => o.to.city),
    ...v.friends.map((f) => f.city),
    ...v.inbox.map((r) => r.from?.city).filter((c): c is string => !!c),
  ];
  const places = await placesById(db, cityIds, locale);
  const placeName = (id?: string | null) => (id ? (places.get(id)?.name ?? "") : "");

  type L = { name: string; userId: string | null; city: string } | null | undefined;
  const nameOf = (l: L) => (!l ? t.deadLoft : l.userId === null ? t.hauntedName : l.name);
  const cityOfLoft = (loftId: string) => (loftId === loft.id ? loft.city : v.lofts.get(loftId)?.city ?? v.inbox.find((r) => r.from?.id === loftId)?.from?.city);
  const ringOf = (homeLoftId: string, id: string) => ring(places.get(cityOfLoft(homeLoftId) ?? "")?.country ?? "??", id);
  const bodyOf = (b: string) => (b === HAUNTED_LETTER_KEY ? t.hauntedLetter : b);

  const visitorsHere = new Set(v.here.filter((p) => p.homeLoftId !== loft.id).map((p) => p.id));
  const pigeons: ScenePigeon[] = v.here
    .filter((p) => p.state === "home" || p.state === "away" || p.state === "stray")
    .map((p) => ({
      id: p.id,
      name: p.name,
      appearance: p.appearance,
      ring: ringOf(p.homeLoftId, p.id),
      state: p.state as ScenePigeon["state"],
      ghost: p.ghost,
      mine: p.homeLoftId === loft.id,
      homeName: nameOf(v.lofts.get(p.homeLoftId) ?? (p.homeLoftId === loft.id ? loft : undefined)),
      care: p.care,
    }));

  const letters: SceneLetter[] = v.inbox.map(({ letter, from, pigeon }) => ({
    id: letter.id,
    kind: (["letter", "stray", "ghost", "raven"].includes(letter.kind) ? letter.kind : "letter") as SceneLetter["kind"],
    body: bodyOf(letter.body),
    from: letter.kind === "raven" ? t.unknownSender : nameOf(from),
    route: letter.kind === "raven" || !from ? "" : `${placeName(from.city)} → ${placeName(loft.city)}`,
    when: letter.createdAt.toLocaleString(locale),
    unread: !letter.readAt,
    pigeon: pigeon ? { id: pigeon.id, name: pigeon.name, appearance: pigeon.appearance, ring: ringOf(pigeon.homeLoftId, pigeon.id) } : null,
    canReply: !!pigeon && visitorsHere.has(pigeon.id),
    canBlock: !!from && from.userId !== null && from.id !== loft.id,
  }));

  const giftCode = GIFT_CODE.test(params.regalo ?? "") ? params.regalo : v.openGifts[0]?.code;
  const nextArrival = [...v.outgoing.map((o) => o.flight.arrivesAt), ...v.incoming.map((i) => i.arrivesAt)];
  if (v.growth.nextHatchAt) nextArrival.push(v.growth.nextHatchAt);
  const nextRefresh = nextArrival.sort((a, b) => +a - +b)[0];

  return (
    <>
      <AutoRefresh at={nextRefresh?.toISOString()} />
      {note && <div className="note">{note}</div>}

      {seal && (
        <div className="panel pum" style={{ marginBottom: 14 }}>
          <div className="lbl">{t.sealTitle}</div>
          <div className="seal">{seal}</div>
          <p className="muted">{t.sealSave}</p>
          <form action={dismissSealAction}>
            <button className="go">{t.sealDone}</button>
          </form>
        </div>
      )}

      {v.openGifts.length > 0 && (
        <div className="panel tox" style={{ marginBottom: 14 }}>
          <div className="lbl">{t.giftTitle}</div>
          <p className="muted">{t.giftShare}</p>
          {v.openGifts.map((g) => (
            <code className="link" key={g.code} style={{ display: "block", marginTop: 6 }}>
              {origin}/regalo/{g.code}
            </code>
          ))}
        </div>
      )}

      <HouseScene
        locale={locale}
        loftName={loft.name}
        cityName={placeName(loft.city)}
        moon={moon}
        night={night}
        growth={{ ...v.growth, nextHatchAt: v.growth.nextHatchAt?.toISOString() ?? null }}
        pigeons={pigeons}
        flights={v.outgoing.map(({ flight, pigeon, to }) => ({
          id: flight.id,
          label: `${pigeon.name} → ${flight.toLoftId === flight.fromLoftId ? t.toFog : nameOf(to)}`,
          departed: flight.departedAt.toISOString(),
          arrives: flight.arrivesAt.toISOString(),
          appearance: pigeon.appearance,
        }))}
        incoming={v.incoming.length}
        friends={v.friends.map((f) => ({ id: f.id, name: f.name, city: placeName(f.city) }))}
        letters={letters}
        ghostUnlocked={v.ghostUnlocked}
        giftLink={giftCode ? `${origin}/regalo/${giftCode}` : null}
        adoptCare={ADOPT_CARE}
        messageMax={MESSAGE_MAX}
      />

      {v.blocked.length > 0 && (
        <section className="panel blood" style={{ marginTop: 18 }}>
          <div className="lbl">{t.blockedTitle}</div>
          {v.blocked.map((b) => (
            <div key={b.blockedLoftId} className="row" style={{ marginBottom: 6 }}>
              <span className="muted">{t.blockedOn(b.createdAt.toLocaleDateString(locale))}</span>
              <form action={unblockAction}>
                <input type="hidden" name="loft" value={b.blockedLoftId} />
                <button>{t.unblock}</button>
              </form>
            </div>
          ))}
        </section>
      )}

      <form action={forgetAction} style={{ marginTop: 18 }}>
        <button title={t.forgetTitle}>{t.forget}</button>
      </form>
    </>
  );
}
