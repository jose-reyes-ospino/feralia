import { cookies, headers } from "next/headers";
import * as SunCalc from "suncalc";
import { careAction, cancelGiftAction, dismissSealAction, forgetAction, giftAction, readAction, sendAction } from "./actions";
import { NewLoftForm, Pigeon, Title } from "./components";
import { AutoRefresh, FlightTrack } from "./countdown";
import { currentUserId, SEAL_COOKIE } from "@/lib/auth";
import { cityByCode } from "@/lib/cities";
import { getDb } from "@/lib/db";
import { ADOPT_CARE, isNight, MESSAGE_MAX, moonName, ring } from "@/lib/game";
import { cityLabel, loftOfUser, loftView, resolveDueFlights } from "@/lib/world";

export const dynamic = "force-dynamic";

const KIND_STAMP: Record<string, { text: string; cls: string }> = {
  letter: { text: "Carta", cls: "tox" },
  stray: { text: "Paloma extraviada", cls: "" },
  ghost: { text: "Paloma fantasma", cls: "tox" },
  raven: { text: "La dejó un cuervo", cls: "pum" },
};

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const userId = await currentUserId();
  const db = await getDb();
  const loft = userId ? await loftOfUser(db, userId) : undefined;

  if (!loft) {
    return (
      <div className="center">
        <Title />
        <p className="sub">Correo por palomas. Una paloma solo vuela a casa.</p>
        {params.nota && <div className="note">{params.nota}</div>}
        <div className="panel tox">
          <div className="lbl">Abre tu palomar</div>
          <NewLoftForm />
        </div>
        <p className="muted" style={{ marginTop: 16 }}>
          ¿Ya tenías uno? <a href="/restaurar">Vuelve con tu sello</a>.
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
  const moon = moonName(SunCalc.getMoonIllumination(now).phase);
  const night = isNight(loft.lon, now);
  const city = cityByCode(loft.city);
  const ringOf = (homeLoftId: string, id: string) => ring(v.lofts.get(homeLoftId)?.city ?? loft.city, id);
  const nextArrival = [...v.outgoing.map((o) => o.flight.arrivesAt), ...v.incoming.map((i) => i.arrivesAt)].sort((a, b) => +a - +b)[0];
  const unread = v.inbox.filter((l) => !l.letter.readAt).length;

  return (
    <>
      <AutoRefresh at={nextArrival?.toISOString()} />
      <Title />
      <p className="sub">
        {loft.name} · {city?.name ?? loft.city} · {moon} · {night ? <b>noche cerrada</b> : "de día"}
      </p>

      {params.nota && <div className="note">{params.nota}</div>}

      {seal && (
        <div className="panel pum" style={{ marginBottom: 18 }}>
          <div className="lbl">El sello de tu palomar</div>
          <div className="seal">{seal}</div>
          <p className="muted">Guárdalo. Es la única forma de volver si pierdes este navegador. No lo volveremos a mostrar.</p>
          <form action={dismissSealAction}>
            <button className="go">Ya lo guardé</button>
          </form>
        </div>
      )}

      {params.regalo && (
        <div className="panel tox" style={{ marginBottom: 18 }}>
          <div className="lbl">Paloma enjaulada para regalar</div>
          <p className="muted">Comparte este enlace. Quien lo abra recibe la paloma y podrá escribirte.</p>
          <code className="link">{origin}/regalo/{params.regalo}</code>
        </div>
      )}

      <div className="grid">
        <section className="panel">
          <div className="lbl">En tu palomar</div>
          <div className="nests">
            {v.here.map((p) => {
              const mine = p.homeLoftId === loft.id;
              const home = v.lofts.get(p.homeLoftId);
              const cls = ["nest", p.state === "stray" ? "stray" : "", p.ghost ? "ghost" : ""].join(" ");
              return (
                <div key={p.id} className={cls}>
                  <Pigeon />
                  <div>{p.name}</div>
                  <small className="ring">{ringOf(p.homeLoftId, p.id)}</small>
                  <small>
                    {mine ? "nació aquí" : p.state === "stray" ? `extraviada · casa: ${home?.name ?? "¿?"}` : `de ${home?.name ?? "¿?"} · ${cityLabel(home?.city ?? "")}`}
                  </small>

                  {mine && (
                    <form action={giftAction}>
                      <input type="hidden" name="pigeon" value={p.id} />
                      <button>Regalar</button>
                    </form>
                  )}

                  {!mine && (
                    <form action={sendAction}>
                      <input type="hidden" name="pigeon" value={p.id} />
                      <textarea name="message" maxLength={MESSAGE_MAX} placeholder={`Escribe a ${home?.name ?? "su casa"}…`} />
                      <button className="go">{p.state === "stray" ? "Soltar con mensaje" : "Enviar"}</button>
                    </form>
                  )}

                  {p.state === "stray" && (
                    <form action={careAction}>
                      <input type="hidden" name="pigeon" value={p.id} />
                      <button>
                        Cuidarla ({p.care}/{ADOPT_CARE})
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
            {v.here.length === 0 && <p className="muted">El palomar está vacío. Algo rasca la puerta.</p>}
          </div>

          {v.openGifts.length > 0 && (
            <>
              <div className="lbl" style={{ marginTop: 18 }}>
                Enjauladas para regalar
              </div>
              {v.openGifts.map((g) => (
                <div key={g.code} className="row" style={{ marginBottom: 8 }}>
                  <code className="link" style={{ flex: 1 }}>
                    {origin}/regalo/{g.code}
                  </code>
                  <form action={cancelGiftAction}>
                    <input type="hidden" name="code" value={g.code} />
                    <button>Cancelar</button>
                  </form>
                </div>
              ))}
            </>
          )}

          {v.away.length > 0 && (
            <>
              <div className="lbl" style={{ marginTop: 18 }}>
                Tus palomas en otros palomares
              </div>
              <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
                {v.away.map((p) => (
                  <li key={p.id}>
                    {p.name}:{" "}
                    {p.state === "flying"
                      ? "volando"
                      : p.state === "gifted"
                        ? "en una jaula, esperando dueño"
                        : `con ${v.lofts.get(p.currentLoftId ?? "")?.name ?? "alguien"}`}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="panel pum">
          <div className="lbl">
            Cartas {unread > 0 ? `· ${unread} sin leer` : ""}
          </div>
          {v.inbox.length === 0 && <p className="muted">Nadie te ha escrito aún. Regala una paloma para que puedan hacerlo.</p>}
          {v.inbox.map(({ letter, from }) => {
            const stamp = KIND_STAMP[letter.kind] ?? KIND_STAMP.letter;
            return (
              <div key={letter.id} className={`letter ${letter.readAt ? "" : "unread"}`}>
                <span className={`stamp ${stamp.cls}`}>{stamp.text}</span>
                <div className="body">«{letter.body || "…"}»</div>
                <div className="meta">
                  {letter.kind === "raven" ? "remitente desconocido" : `de ${from?.name ?? "un palomar que ya no existe"}`} · {letter.createdAt.toLocaleString("es")}
                </div>
                {!letter.readAt && (
                  <form action={readAction} style={{ marginTop: 6 }}>
                    <input type="hidden" name="letter" value={letter.id} />
                    <button>Marcar leída</button>
                  </form>
                )}
              </div>
            );
          })}
        </section>
      </div>

      <section className="panel tox" style={{ marginTop: 18 }}>
        <div className="lbl">En el aire</div>
        {v.outgoing.length === 0 && v.incoming.length === 0 && <p className="muted">El cielo está quieto.</p>}
        {v.outgoing.map(({ flight, pigeon, to }) => (
          <FlightTrack
            key={flight.id}
            from={loft.name}
            to={to.name}
            departed={flight.departedAt.toISOString()}
            arrives={flight.arrivesAt.toISOString()}
            label={`${pigeon.name} → ${to.name}`}
          />
        ))}
        {v.incoming.length > 0 && <p className="muted">Algo se acerca a tu palomar… ({v.incoming.length})</p>}
      </section>

      <form action={forgetAction} style={{ marginTop: 28 }}>
        <button title="Necesitarás tu sello para volver">Olvidar este navegador</button>
      </form>
    </>
  );
}
