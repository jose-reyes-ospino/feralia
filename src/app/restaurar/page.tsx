import { restoreAction } from "../actions";
import { Title } from "../components";

const ERRORS: Record<string, string> = {
  wrong: "Ese sello no abre ningún palomar.",
  limited: "Demasiados intentos. Espera una hora.",
};

export default async function Restore({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <div className="center">
      <Title />
      <p className="sub">Vuelve a tu palomar</p>
      {e && ERRORS[e] && <div className="note">{ERRORS[e]}</div>}
      <div className="panel pum">
        <div className="lbl">Escribe tu sello</div>
        <form action={restoreAction} className="stack">
          <input name="phrase" placeholder="niebla cuervo farol luna cripta vela" autoComplete="off" required />
          <button className="go">Abrir</button>
        </form>
      </div>
      <p className="muted" style={{ marginTop: 16 }}>
        <a href="/">Abrir un palomar nuevo</a>
      </p>
    </div>
  );
}
