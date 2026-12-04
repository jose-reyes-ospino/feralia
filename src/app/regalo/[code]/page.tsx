import { claimGiftAction } from "../../actions";
import { NewLoftForm, Title } from "../../components";
import { Dove } from "../../house/dove";
import { storedAppearance } from "@/lib/appearance";
import { currentUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDict } from "@/lib/locale";
import { placesById } from "@/lib/places";
import { getGift, loftOfUser } from "@/lib/world";

export const dynamic = "force-dynamic";

export default async function Gift({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { t, locale } = await getDict();
  const db = await getDb();
  const gift = await getGift(db, code);
  const userId = await currentUserId();
  const loft = userId ? await loftOfUser(db, userId) : undefined;

  if (!gift || gift.gift.claimedBy) {
    return (
      <div className="center">
        <Title t={t} />
        <div className="panel blood">
          <div className="lbl">{t.emptyCage}</div>
          <p>{t.emptyCageText}</p>
          <a className="btn" href="/">
            {t.goLoft}
          </a>
        </div>
      </div>
    );
  }

  const own = loft?.id === gift.from.id;
  const fromCity = (await placesById(db, [gift.from.city], locale)).get(gift.from.city)?.name ?? "";
  return (
    <div className="center">
      <Title t={t} />
      <p className="sub">{t.giftedSub}</p>
      <div className="panel tox stack">
        <div className="nest" style={{ maxWidth: 200, margin: "0 auto" }}>
          <Dove appearance={storedAppearance(gift.pigeon.appearance)} title={gift.pigeon.name} />
          <div>{gift.pigeon.name}</div>
          <small>{t.fromLoft(gift.from.name, fromCity)}</small>
        </div>
        <p className="muted">{t.giftExplain(gift.from.name)}</p>
        {own ? (
          <p className="muted">{t.ownGift}</p>
        ) : loft ? (
          <form action={claimGiftAction}>
            <input type="hidden" name="code" value={code} />
            <button className="go">{t.takeIt}</button>
          </form>
        ) : (
          <>
            <div className="lbl">{t.firstOpen}</div>
            <NewLoftForm t={t} locale={locale} gift={code} />
          </>
        )}
      </div>
    </div>
  );
}
