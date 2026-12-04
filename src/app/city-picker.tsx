"use client";

import { useEffect, useId, useRef, useState } from "react";

interface Result {
  id: string;
  name: string;
  sub: string;
}

/**
 * Type a city, pick it from the list. The chosen city id goes in a hidden "city" field.
 * The text box stays invalid until a city is picked, so the form cannot be sent without one.
 */
export function CityPicker({ locale, placeholder, none, mustPick }: { locale: string; placeholder: string; none: string; mustPick: string }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    input.current?.setCustomValidity(chosen ? "" : mustPick);
  }, [chosen, mustPick]);

  useEffect(() => {
    if (chosen && text === chosen.name) return;
    const q = text.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(q)}&lang=${locale}`, { signal: ctrl.signal });
        const data = (await res.json()) as { results: Result[] };
        setResults(data.results);
        setActive(0);
        setOpen(true);
      } catch {
        /* aborted or offline: keep the old list */
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [text, locale, chosen]);

  function pick(r: Result) {
    setChosen(r);
    setText(r.name);
    setOpen(false);
  }

  return (
    <div className="picker">
      <input type="hidden" name="city" value={chosen?.id ?? ""} />
      <input
        ref={input}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        required
        onChange={(e) => {
          setText(e.target.value);
          setChosen(null);
        }}
        onFocus={() => results.length && !chosen && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open || !results.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + results.length) % results.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {chosen && <small className="picked">✓ {chosen.sub}</small>}
      {open && (
        <ul id={listId} role="listbox" className="options">
          {results.length === 0 && !loading && <li className="none">{none}</li>}
          {results.map((r, i) => (
            <li
              key={r.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? "on" : ""}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <b>{r.name}</b> <span>{r.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
