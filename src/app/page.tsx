import { cookies, headers } from "next/headers";
import * as SunCalc from "suncalc";
import { blockAction, careAction, cancelGiftAction, dismissSealAction, fogAction, forgetAction, giftAction, readAction, reportAction, sendAction, unblockAction } from "./actions";
import { NewLoftForm, Pigeon, Title } from "./components";
import { AutoRefresh, FlightTrack } from "./countdown";
import { Scene } from "./scene";
import { currentUserId, SEAL_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ADOPT_CARE, isNight, MESSAGE_MAX, moonIndex, ring } from "@/lib/game";
import { HAUNTED_LETTER_KEY } from "@/lib/i18n";
import { getDict } from "@/lib/locale";
import { placesById } from "@/lib/places";
import { loftOfUser, loftView, resolveDueFlights } from "@/lib/world";

export const dynamic = "force-dynamic";

const STAMP_CLASS: Record<string, string> = { letter: "tox", stray: "", ghost: "tox", raven: "pum" };

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const { t, locale } = await getDict();
  const userId = await currentUserId();
  const db = await getDb();
  const loft = userId ? await loftOfUser(db, userId) : undefined;
  // Only known keys become text: a crafted ?n= cannot put its own words on the page.
  const nk = params.n ?? "";
  const giftCode = /^[A-Za-z0-9_-]{12}$/.test(params.regalo ?? "") ? params.regalo : undefined;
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
  const v = await loftView(db, loft);
  const seal = (await cookies()).get(SEAL_COOKIE)?.value;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
  const now = new Date();
  const moon = t.moon[moonIndex(SunCalc.getMoonIllumination(now).phase)];
  const night = isNight(loft.lon, now);
  const places = await placesById(db, [loft.city, ...[...v.lofts.values()].map((l) => l.city), ...v.outgoing.map((o) => o.to.city)], locale);
  const placeName = (id?: string) => (id ? (places.get(id)?.name ?? "") : "");

  // Lofts with no owner (the haunted one) are shown in the reader's language.
  type L = { name: string; userId: string | null; city: string } | null | undefined;
  const nameOf = (l: L) => (!l ? t.deadLoft : l.userId === null ? t.hauntedName : l.name);
  const ringOf = (homeLoftId: string, id: string) => ring(places.get(v.lofts.get(homeLoftId)?.city ?? loft.city)?.country ?? "??", id);
  const nextArrival = [...v.outgoing.map((o) => o.flight.arrivesAt), ...v.incoming.map((i) => i.arrivesAt)].sort((a, b) => +a - +b)[0];
  const unread = v.inbox.filter((l) => !l.letter.readAt).length;
  const bodyOf = (b: string) => (b === HAUNTED_LETTER_KEY ? t.hauntedLetter : b);
  // Strays still waiting in this loft can carry a reply home.
  const strayHere = new Set(v.here.filter((p) => p.state === "stray").map((p) => p.id));
  const toLabel = (f: { fromLoftId: string; toLoftId: string }, to: L) => (f.toLoftId === f.fromLoftId ? t.toFog : nameOf(to));

  return (
    <>
      <AutoRefresh at={nextArrival?.toISOString()} />
      <Title t={t} />
      <p className="sub">
        {loft.name} · {placeName(loft.city)} · {moon} · {night ? <b>{t.night}</b> : t.day}
      </p>

      {note && <div className="note">{note}</div>}

      {seal && (
        <div className="panel pum" style={{ marginBottom: 18 }}>
          <div className="lbl">{t.sealTitle}</div>
          <div className="seal">{seal}</div>
          <p className="muted">{t.sealSave}</p>
          <form action={dismissSealAction}>
            <button className="go">{t.sealDone}</button>
          </form>
        </div>
      )}

      {giftCode && (
        <div className="panel tox" style={{ marginBottom: 18 }}>
          <div className="lbl">{t.giftTitle}</div>
          <p className="muted">{t.giftShare}</p>
          <code className="link">
            {origin}/regalo/{giftCode}
          </code>
        </div>
      )}

      <Scene
        pigeons={v.here.map((p) => ({ id: p.id, name: p.name, stray: p.state === "stray", ghost: p.ghost }))}
        flights={v.outgoing.map(({ flight, pigeon, to }) => ({
          id: flight.id,
          label: `${pigeon.name} → ${toLabel(flight, to)}`,
          departed: flight.departedAt.toISOString(),
          arrives: flight.arrivesAt.toISOString(),
        }))}
        arrivals={v.inbox
          .filter((l) => !l.letter.readAt)
          .slice(0, 5)
          .map(({ letter, from }) => ({
            id: letter.id,
            kind: letter.kind,
            body: bodyOf(letter.body),
            from: letter.kind === "raven" ? t.unknownSender : t.fromSender(nameOf(from)),
          }))}
        incoming={v.incoming.length}
        text={{ arrivedStray: t.arrivedStray, arrivedGhost: t.arrivedGhost, arrivedLetter: t.arrivedLetter, readIt: t.readIt, close: t.close, tapPigeon: t.tapPigeon }}
      />

      <div className="grid">
        <section className="panel">
          <div className="lbl">{t.inLoft}</div>
          <div className="nests">
            {v.here.map((p) => {
              const mine = p.homeLoftId === loft.id;
              const home = v.lofts.get(p.homeLoftId);
              const cls = ["nest", p.state === "stray" ? "stray" : "", p.ghost ? "ghost" : ""].join(" ");
              return (
                <div key={p.id} id={`pigeon-${p.id}`} className={cls}>
                  <Pigeon />
                  <div>{p.name}</div>
                  <small className="ring">{ringOf(p.homeLoftId, p.id)}</small>
                  <small>
                    {mine
                      ? t.bornHere
                      : p.state === "stray"
                        ? t.strayHome(nameOf(home))
                        : t.fromLoft(nameOf(home), placeName(home?.city))}
                  </small>

                  {mine && (
                    <>
                      <form action={fogAction}>
                        <input type="hidden" name="pigeon" value={p.id} />
                        <textarea name="message" maxLength={MESSAGE_MAX} placeholder={t.fogPlaceholder} required />
                        <button className="go">{t.fog}</button>
                        <small className="hint">{t.fogHint}</small>
                      </form>
                      <form action={giftAction}>
                        <input type="hidden" name="pigeon" value={p.id} />
                        <button>{t.gift}</button>
                      </form>
                    </>
                  )}

                  {!mine && (
                    <form action={sendAction}>
                      <input type="hidden" name="pigeon" value={p.id} />
                      <textarea name="message" maxLength={MESSAGE_MAX} placeholder={t.writeTo(home ? nameOf(home) : t.itsHome)} />
                      <button className="go">{p.state === "stray" ? t.releaseWithMsg : t.send}</button>
                      <small className="hint">{t.privacyHint}</small>
                    </form>
                  )}

                  {p.state === "stray" && (
                    <form action={careAction}>
                      <input type="hidden" name="pigeon" value={p.id} />
                      <button>{t.care(p.care, ADOPT_CARE)}</button>
                    </form>
                  )}
                </div>
              );
            })}
            {v.here.length === 0 && <p className="muted">{t.emptyLoft}</p>}
          </div>

          {v.openGifts.length > 0 && (
            <>
              <div className="lbl" style={{ marginTop: 18 }}>
                {t.caged}
              </div>
              {v.openGifts.map((g) => (
                <div key={g.code} className="row" style={{ marginBottom: 8 }}>
                  <code className="link" style={{ flex: 1 }}>
                    {origin}/regalo/{g.code}
                  </code>
                  <form action={cancelGiftAction}>
                    <input type="hidden" name="code" value={g.code} />
                    <button>{t.cancel}</button>
                  </form>
                </div>
              ))}
            </>
          )}

          {v.away.length > 0 && (
            <>
              <div className="lbl" style={{ marginTop: 18 }}>
                {t.awayTitle}
              </div>
              <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
                {v.away.map((p) => (
                  <li key={p.id}>
                    {p.name}:{" "}
                    {p.state === "flying"
                      ? t.flying
                      : p.state === "gifted"
                        ? t.inCage
                        : t.withLoft(v.lofts.get(p.currentLoftId ?? "")?.name ?? t.someone)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="panel pum">
          <div className="lbl">
            {t.letters} {unread > 0 ? `· ${t.unread(unread)}` : ""}
          </div>
          {v.inbox.length === 0 && <p className="muted">{t.noLetters}</p>}
          {v.inbox.map(({ letter, from }) => {
            const kind = (letter.kind in t.stamp ? letter.kind : "letter") as keyof typeof t.stamp;
            const body = bodyOf(letter.body);
            const canReply = letter.kind === "stray" && !!letter.pigeonId && strayHere.has(letter.pigeonId);
            return (
              <div key={letter.id} id={`letter-${letter.id}`} className={`letter ${letter.readAt ? "" : "unread"}`}>
                <span className={`stamp ${STAMP_CLASS[kind]}`}>{t.stamp[kind]}</span>
                <div className="body">«{body || "…"}»</div>
                <div className="meta">
                  {letter.kind === "raven" ? t.unknownSender : t.fromSender(nameOf(from))} · {letter.createdAt.toLocaleString(locale)}
                </div>
                {canReply && (
                  <form action={sendAction} className="stack" style={{ marginTop: 8 }}>
                    <input type="hidden" name="pigeon" value={letter.pigeonId!} />
                    <textarea name="message" maxLength={MESSAGE_MAX} placeholder={t.writeTo(nameOf(from))} required />
                    <button className="go">{t.reply}</button>
                    <small className="hint">
                      {t.replyHint} {t.privacyHint}
                    </small>
                  </form>
                )}
                <div className="row" style={{ marginTop: 6 }}>
                  {!letter.readAt && (
                    <form action={readAction}>
                      <input type="hidden" name="letter" value={letter.id} />
                      <button>{t.markRead}</button>
                    </form>
                  )}
                  {from && from.userId !== null && (
                    <>
                      <form action={blockAction}>
                        <input type="hidden" name="letter" value={letter.id} />
                        <button>{t.block}</button>
                      </form>
                      <form action={reportAction}>
                        <input type="hidden" name="letter" value={letter.id} />
                        <button className="danger">{t.report}</button>
                      </form>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <section className="panel tox" style={{ marginTop: 18 }}>
        <div className="lbl">{t.inAir}</div>
        {v.outgoing.length === 0 && v.incoming.length === 0 && <p className="muted">{t.skyStill}</p>}
        {v.outgoing.map(({ flight, pigeon, to }) => (
          <FlightTrack
            key={flight.id}
            from={loft.name}
            to={toLabel(flight, to)}
            departed={flight.departedAt.toISOString()}
            arrives={flight.arrivesAt.toISOString()}
            label={`${pigeon.name} → ${toLabel(flight, to)}`}
            arriving={t.arriving}
          />
        ))}
        {v.incoming.length > 0 && <p className="muted">{t.approaching(v.incoming.length)}</p>}
      </section>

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

      <form action={forgetAction} style={{ marginTop: 28 }}>
        <button title={t.forgetTitle}>{t.forget}</button>
      </form>
    </>
  );
}
