import React, { useEffect, useRef } from 'react';
import {
  Renderer,
  Stave,
  StaveNote,
  StaveTie,
  Voice,
  Formatter,
  Accidental,
  Articulation,
  Curve,
  Beam
} from 'vexflow';

const ACTIVE_COLOR = '#f59e0b'; // amber-500

const setElementPalette = (el, color) => {
  if (!el) return;
  const tag = el.tagName?.toLowerCase();
  if (tag === 'text') {
    el.setAttribute('fill', color);
    el.style.fill = color;
    return;
  }
  const currentFill = el.getAttribute('fill');
  const currentStroke = el.getAttribute('stroke');

  if (currentFill !== 'none') {
    el.setAttribute('fill', color);
    el.style.fill = color;
  }
  if (currentStroke !== 'none') {
    el.setAttribute('stroke', color);
    el.style.stroke = color;
  }
};

const applyActiveNoteColors = (container, activeIndex, inkColor) => {
  if (!container) return;

  const groups = container.querySelectorAll('[data-note-index]');
  groups.forEach((group) => {
    const idx = Number(group.getAttribute('data-note-index'));
    const isActive = idx === activeIndex;
    const color = isActive ? ACTIVE_COLOR : inkColor;

    group.setAttribute('data-active', isActive ? 'true' : 'false');
    setElementPalette(group, color);

    const targets = group.querySelectorAll('path, ellipse, circle, rect, polygon, text, g');
    targets.forEach((el) => {
      if (el.getAttribute('fill') === 'none' && el.getAttribute('stroke') === 'none') {
        return;
      }
      setElementPalette(el, color);
    });
  });
};

const VexFlowSystem = ({
  system,
  clef = 'treble',
  beatsPerBar = 4,
  activeIndex = -1,
  isActiveSystem = false,
  theme = 'light',
  systemRef
}) => {
  const hostRef = useRef(null);
  const isDark = theme === 'dark';
  const inkColor = isDark ? '#f1f5f9' : '#0f172a';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';

    const barCount = Math.max(1, system.barCount);
    const maxNotesInSystem = Math.max(
      0,
      ...Array.from({ length: barCount }, (_, b) =>
        system.notes.filter(
          (ev) =>
            Math.min(
              barCount - 1,
              Math.max(0, Math.floor(ev.relStartBeat / beatsPerBar))
            ) === b
        ).length
      )
    );
    const densityBoost = maxNotesInSystem >= 6 ? 55 : maxNotesInSystem >= 4 ? 25 : 0;
    const barWidth = 225 + densityBoost;
    const leftMargin = 16;
    const staveWidth = barCount * barWidth;
    const width = staveWidth + leftMargin + 28;
    const height = 164;

    const renderer = new Renderer(host, Renderer.Backends.SVG);
    renderer.resize(width, height);
    const context = renderer.getContext();

    const notesByBar = Array.from({ length: barCount }, () => []);
    system.notes.forEach((ev) => {
      const relBar = Math.min(
        barCount - 1,
        Math.max(0, Math.floor(ev.relStartBeat / beatsPerBar))
      );
      notesByBar[relBar].push(ev);
    });

    const vfNoteMap = new Map();
    const curvesToDraw = [];

    for (let b = 0; b < barCount; b++) {
      const x = leftMargin + b * barWidth;
      const stave = new Stave(x, 34, barWidth);
      if (b === 0) {
        stave.addClef(clef);
        if (system.startBar === 0) {
          stave.addTimeSignature(`${beatsPerBar}/4`);
        }
      }
      stave.setContext(context).draw();

      const barEvents = notesByBar[b];
      if (!barEvents.length) continue;

      const staveNotes = barEvents.map((ev) => {
        const key = ev.isRest
          ? clef === 'bass'
            ? 'D/3'
            : 'B/4'
          : `${ev.letter.toLowerCase()}/${ev.octave}`;

        const note = new StaveNote({
          keys: [key],
          duration: ev.vfDuration,
          clef
        });

        if (!ev.isRest && (ev.accidental === '#' || ev.accidental === 'b')) {
          note.addModifier(new Accidental(ev.accidental), 0);
        }

        if (!ev.isRest && (ev.bowing === 'D' || ev.bowing === 'U')) {
          const code = ev.bowing === 'D' ? 'a,' : 'am';
          note.addModifier(new Articulation(code).setPosition(3), 0);
        }

        vfNoteMap.set(ev.index, { ev, note });
        return note;
      });

      const voice = new Voice({ num_beats: beatsPerBar, beat_value: 4 }).setStrict(false);
      voice.addTickables(staveNotes);

      const clefPad = b === 0 ? (system.startBar === 0 ? 92 : 66) : 24;
      new Formatter()
        .joinVoices([voice])
        .format([voice], Math.max(90, barWidth - clefPad));

      const beamables = staveNotes.filter((n) => n.getDuration() === '8');
      const beams = beamables.length >= 2 ? Beam.generateBeams(beamables) : [];

      voice.draw(context, stave);
      beams.forEach((beam) => beam.setContext(context).draw());

      barEvents.forEach((ev, i) => {
        const el = staveNotes[i]?.getSVGElement?.();
        if (!el) return;
        el.setAttribute('data-note-index', String(ev.index));
      });

      barEvents.forEach((ev) => {
        if (!ev.isRest && ev.tieNext && vfNoteMap.has(ev.index + 1)) {
          const fromEntry = vfNoteMap.get(ev.index);
          const toEntry = vfNoteMap.get(ev.index + 1);
          if (fromEntry && toEntry && !toEntry.ev.isRest) {
            curvesToDraw.push({
              kind: 'tie',
              from: fromEntry.note,
              to: toEntry.note
            });
          }
        }
      });
    }

    const slurBuckets = new Map();
    system.notes.forEach((ev) => {
      if (!ev.slurGroup) return;
      if (!slurBuckets.has(ev.slurGroup)) slurBuckets.set(ev.slurGroup, []);
      const entry = vfNoteMap.get(ev.index);
      if (entry) slurBuckets.get(ev.slurGroup).push(entry.note);
    });
    slurBuckets.forEach((groupNotes) => {
      if (groupNotes.length >= 2) {
        curvesToDraw.push({
          kind: 'slur',
          from: groupNotes[0],
          to: groupNotes[groupNotes.length - 1]
        });
      }
    });

    curvesToDraw.forEach(({ kind, from, to }) => {
      if (kind === 'tie') {
        new StaveTie({
          firstNote: from,
          lastNote: to,
          firstIndices: [0],
          lastIndices: [0]
        })
          .setContext(context)
          .draw();
      } else {
        new Curve(from, to, {
          cps: [
            { x: 0, y: 14 },
            { x: 0, y: 14 }
          ]
        })
          .setContext(context)
          .draw();
      }
    });

// Apply theme ink across the entire SVG first (staves, clefs, time sigs, beams, ties, slurs)
    const svg = host.querySelector('svg');
    if (svg) {
      svg.style.maxWidth = 'none';
      svg
        .querySelectorAll('path, line, rect, polygon, ellipse, circle, text')
        .forEach((shape) => {
          const tag = shape.tagName?.toLowerCase();
          if (tag === 'text') {
            shape.setAttribute('fill', inkColor);
            shape.style.fill = inkColor;
            return;
          }
          if (shape.getAttribute('fill') !== 'none') {
            shape.setAttribute('fill', inkColor);
            shape.style.fill = inkColor;
          }
          if (shape.getAttribute('stroke') !== 'none') {
            shape.setAttribute('stroke', inkColor);
            shape.style.stroke = inkColor;
          }
        });
    }
    

    applyActiveNoteColors(host, activeIndex, inkColor);
  }, [system, clef, beatsPerBar, inkColor]);

  useEffect(() => {
    applyActiveNoteColors(hostRef.current, activeIndex, inkColor);
  }, [activeIndex, inkColor]);

  return (
    <div
      ref={(el) => {
        if (systemRef) systemRef.current = el;
      }}
      className={`bg-white dark:bg-slate-900 rounded-3xl border p-3 overflow-x-auto transition-colors ${
        isActiveSystem
          ? 'border-amber-400/80 dark:border-amber-500/70'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 px-2 mb-1">
        m.{system.startBar + 1}
      </div>
      <div ref={hostRef} className="select-none mx-auto w-fit" />
    </div>
  );
};

export default VexFlowSystem;