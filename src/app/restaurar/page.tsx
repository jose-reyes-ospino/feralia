import { restoreAction } from "../actions";
import { Title } from "../components";
import { getDict } from "@/lib/locale";

export default async function Restore({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const { t } = await getDict();
  return (
    <div className="center">
      <Title t={t} />
      <p className="sub">{t.restoreSub}</p>
      {e && Object.hasOwn(t.restoreErr, e) && <div className="note">{t.restoreErr[e]}</div>}
      <div className="panel pum">
        <div className="lbl">{t.enterSeal}</div>
        <form action={restoreAction} className="stack">
          <input name="phrase" placeholder="niebla cuervo farol luna cripta vela" autoComplete="off" required />
          <button className="go">{t.open}</button>
        </form>
      </div>
      <p className="muted" style={{ marginTop: 16 }}>
        <a href="/">{t.newLoft}</a>
      </p>
    </div>
  );
}
