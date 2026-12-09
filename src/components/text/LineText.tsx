import React from "react";
import type { Word } from "./accent";

/** Renders one wrapped line, colouring [[accent]] parts. */
export const LineText: React.FC<{ words: Word[]; accentColor?: string }> = ({ words, accentColor }) => (
  <>
    {words.map((w, i) => (
      <React.Fragment key={i}>
        {i > 0 ? " " : null}
        {w.parts.map((p, j) =>
          p.accent && accentColor ? (
            <span key={j} style={{ color: accentColor }}>
              {p.text}
            </span>
          ) : (
            <React.Fragment key={j}>{p.text}</React.Fragment>
          ),
        )}
      </React.Fragment>
    ))}
  </>
);
