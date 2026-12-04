import { claimGiftAction } from "../../actions";
import { NewLoftForm, Pigeon, Title } from "../../components";
import { currentUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cityLabel, getGift, loftOfUser } from "@/lib/world";

export const dynamic = "force-dynamic";

export default async function Gift({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const db = await getDb();
  const gift = await getGift(db, code);
  const userId = await currentUserId();
  const loft = userId ? await loftOfUser(db, userId) : undefined;

  if (!gift || gift.gift.claimedBy) {
    return (
      <div className="center">
        <Title />
        <div className="panel blood">
          <div className="lbl">Jaula vacía</div>
          <p>Esta paloma ya encontró dueño, o nunca existió.</p>
          <a className="btn" href="/">Ir a mi palomar</a>
        </div>
      </div>
    );
  }

  const own = loft?.id === gift.from.id;
  return (
    <div className="center">
      <Title />
      <p className="sub">Te regalan una paloma</p>
      <div className="panel tox stack">
        <div className="nest" style={{ maxWidth: 200, margin: "0 auto" }}>
          <Pigeon />
          <div>{gift.pigeon.name}</div>
          <small>
            de {gift.from.name} · {cityLabel(gift.from.city)}
          </small>
        </div>
        <p className="muted">Con ella podrás escribir a {gift.from.name}. Cuando la sueltes, volará a su casa con tu carta.</p>
        {own ? (
          <p className="muted">Es tu propia paloma. Comparte el enlace con otra persona.</p>
        ) : loft ? (
          <form action={claimGiftAction}>
            <input type="hidden" name="code" value={code} />
            <button className="go">Llevarla a mi palomar</button>
          </form>
        ) : (
          <>
            <div className="lbl">Primero, abre tu palomar</div>
            <NewLoftForm gift={code} />
          </>
        )}
      </div>
    </div>
  );
}
