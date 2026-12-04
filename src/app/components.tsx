import { createLoftAction } from "./actions";
import { CITIES } from "@/lib/cities";

export { Pigeon } from "./pigeon";

export function Title() {
  return (
    <h1 className="neon">
      El Palomar <span>Maldito</span>
    </h1>
  );
}

/** Creates an anonymous account and a loft. With a gift code, claims the gift too. */
export function NewLoftForm({ gift }: { gift?: string }) {
  return (
    <form action={createLoftAction} className="stack">
      {gift && <input type="hidden" name="gift" value={gift} />}
      <label>
        Nombre de tu palomar
        <input name="name" maxLength={40} placeholder="El palomar del sótano" required />
      </label>
      <label>
        Ciudad (solo la ciudad, nunca tu dirección)
        <select name="city" defaultValue="BOG" required>
          {CITIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <button className="go" type="submit">
        Encender el farol
      </button>
      <p className="muted">Sin correo ni contraseña. Te daremos un sello secreto para volver.</p>
    </form>
  );
}
