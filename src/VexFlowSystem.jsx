import React, { useEffect, useRef, useState } from 'react';
import {
  Renderer,
  Stave,
  StaveNote,
  StaveTie,
  Voice,
  Formatter,
  Accidental,
  Articulation,
  Annotation,
  Curve,
  Beam,
  Dot
} from 'vexflow';

const ACTIVE_COLOR = '#f59e0b'; // amber-500

const KEY_ACCIDENTAL_COUNTS = {
  C: 0,
  Am: 0,
  G: 1,
  Em: 1,
  F: 1,
  Dm: 1,
  D: 2,
  Bm: 2,
  Bb: 2,
  Gm: 2,
  A: 3,
  'F#m': 3,
  Eb: 3,
  Cm: 3,
  E: 4,
  'C#m': 4,
  Ab: 4,
  Fm: 4,
  B: 5,
  'G#m': 5,
  Db: 5,
  Bbm: 5,
  'F#': 6,
  'D#m': 6,
  Gb: 6,
  Ebm: 6,
  'C#': 7,
  'A#m': 7,
  Cb: 7,
  Abm: 7
};

const parseEventPitch = (ev, clef) => {
  if (ev.isRest) {
    return clef === 'bass' ? 'D/3' : 'B/4';
  }
  if (ev.letter && ev.octave !== undefined) {
    return `${ev.letter.toLowerCase()}/${ev.octave}`;
  }
  const match = String(ev.note || 'C4').match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!match) return 'C/4';
  return `${match[1].toLowerCase()}/${match[3]}`;
};

const getEventAccidental = (ev) => {
  if (ev.isRest) return null;
  if (ev.accidental === '#' || ev.accidental === 'b' || ev.accidental === 'n') {
    return ev.accidental;
  }
  const match = String(ev.note || '').match(/^[A-Ga-g]([#b])(?:-?\d+)$/);
  return match ? match[1] : null;
};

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

const drawHairpin = (ctx, x1, x2, y, direction = 'decrescendo', strokeColor = '#0f172a') => {
  ctx.save();
  ctx.beginPath();
  if (typeof ctx.setStrokeStyle === 'function') {
    ctx.setStrokeStyle(strokeColor);
  }
  ctx.lineWidth = 1.4;
  if (direction === 'crescendo') {
    ctx.moveTo(x2, y - 6);
    ctx.lineTo(x1, y);
    ctx.lineTo(x2, y + 6);
  } else {
    ctx.moveTo(x1, y - 6);
    ctx.lineTo(x2, y);
    ctx.lineTo(x1, y + 6);
  }
  ctx.stroke();
  ctx.restore();
};

const VexFlowSystem = ({
  system,
  clef = 'treble',
  keySignature = 'C',
  beatsPerBar = 4,
  activeIndex = -1,
  isActiveSystem = false,
  theme = 'light',
  systemRef
}) => {
  const hostRef = useRef(null);
  const isDark = theme === 'dark';
  const inkColor = isDark ? '#f1f5f9' : '#0f172a';

  const [containerWidth, setContainerWidth] = useState(640);

  useEffect(() => {
    const el = hostRef.current?.parentElement;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let lastWidth = Math.round(el.clientWidth);
    if (lastWidth > 0) setContainerWidth(lastWidth);

    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect?.width ?? 0);
      if (next > 0 && Math.abs(next - lastWidth) >= 12) {
        lastWidth = next;
        setContainerWidth(next);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';

    const isCompact = containerWidth < 720;
    const events = system.notes || [];
    const noteCount = events.length;
    const accidentalCount = events.filter((n) => Boolean(getEventAccidental(n))).length;
    const keyGlyphCount =
      KEY_ACCIDENTAL_COUNTS[keySignature] ?? (keySignature && keySignature !== 'C' ? 2 : 0);

    const perNoteSpacing = isCompact ? 30 : 46;
    const accidentalSpacing = isCompact ? 12 : 20;
    const keySigExtra = keyGlyphCount * (isCompact ? 9 : 13);
    const baseMinWidth = (isCompact ? 220 : 280) + keySigExtra;
    const minDensityWidth =
      baseMinWidth + noteCount * perNoteSpacing + accidentalCount * accidentalSpacing;

    const cardInnerWidth = Math.max(240, containerWidth - (isCompact ? 8 : 24));
    const shouldScroll = minDensityWidth > cardInnerWidth;
    const width = shouldScroll ? minDensityWidth : cardInnerWidth;
    const hasDynamicsOrHairpins = events.some((ev) => Boolean(ev.dynamics || ev.hairpin));
    const height = (isCompact ? 168 : 184) + (hasDynamicsOrHairpins ? 24 : 0);

    const staveX = isCompact ? 6 : 12;
    const staveWidth = Math.max(200, width - staveX * 2);
    const baseReservedLeft =
      system.startBar === 0 ? (isCompact ? 82 : 112) : isCompact ? 46 : 66;
    const reservedLeft = baseReservedLeft + keySigExtra;
    const rightPad = isCompact ? 12 : 28;
    const formatWidth = Math.max(100, staveWidth - reservedLeft - rightPad);

    const renderer = new Renderer(host, Renderer.Backends.SVG);
    renderer.resize(width, height);
    const context = renderer.getContext();

    const staveY = isCompact ? 34 : 40;
    const stave = new Stave(staveX, staveY, staveWidth);
    stave.addClef(clef);
    if (keySignature && keySignature !== 'C') {
      try {
        stave.addKeySignature(keySignature);
      } catch (err) {
        console.warn('Unsupported keySignature:', keySignature, err);
      }
    }
    if (system.startBar === 0) {
      stave.addTimeSignature(`${beatsPerBar}/4`);
    }
    stave.setContext(context).draw();

    const vfNoteMap = new Map();
    const curvesToDraw = [];

    if (events.length > 0) {
      const staveNotes = events.map((ev) => {
        const key = parseEventPitch(ev, clef);
        const note = new StaveNote({
          keys: [key],
          duration: ev.vfDuration,
          clef
        });

        if (ev.isDotted || String(ev.vfDuration || '').includes('d')) {
          Dot.buildAndAttach([note], { all: true });
        }

        const accidental = getEventAccidental(ev);
        if (accidental) {
          note.addModifier(new Accidental(accidental), 0);
        }

        const bow = ev.bows ?? ev.bowing;
        if (!ev.isRest && (bow === 'D' || bow === 'U')) {
          const code = bow === 'D' ? 'a|' : 'av';
          note.addModifier(new Articulation(code).setPosition(3), 0);
        }

        if (!ev.isRest && ev.staccato) {
          note.addModifier(new Articulation('a.').setPosition(3), 0);
        }

        if (!ev.isRest && ev.dynamics) {
          const dyn = new Annotation(ev.dynamics)
            .setFont('Times', 13, 'italic bold')
            .setVerticalJustification(Annotation.VerticalJustify.BOTTOM);
          note.addModifier(dyn, 0);
        }

        vfNoteMap.set(ev.index, { ev, note });
        return note;
      });

      const voice = new Voice({ num_beats: beatsPerBar, beat_value: 4 }).setStrict(false);
      voice.addTickables(staveNotes);

      new Formatter().joinVoices([voice]).format([voice], formatWidth);

      // Group consecutive 8th and 16th notes per beat so 4 sixteenths share double beams
      const beamGroups = new Map();
      events.forEach((ev, i) => {
        const note = staveNotes[i];
        const baseDur = note.getDuration().replace(/d$/, '');
        if (ev.isRest || (baseDur !== '8' && baseDur !== '16')) return;
        const beatBucket = Math.floor((ev.relStartBeat ?? 0) + 1e-6);
        if (!beamGroups.has(beatBucket)) beamGroups.set(beatBucket, []);
        beamGroups.get(beatBucket).push(note);
      });

      const beams = [];
      beamGroups.forEach((group) => {
        if (group.length >= 2) {
          beams.push(...Beam.generateBeams(group));
        }
      });

      voice.draw(context, stave);
      beams.forEach((beam) => beam.setContext(context).draw());

      events.forEach((ev, i) => {
        if (!ev.hairpin) return;
        const note = staveNotes[i];
        const nextNote = staveNotes[i + 1];
        const x1 = note.getAbsoluteX() + 14;
        const x2 = nextNote
          ? Math.max(x1 + 28, nextNote.getAbsoluteX() - 6)
          : stave.getX() + stave.getWidth() - 12;
        const y = stave.getYForLine(4) + 34;
        drawHairpin(context, x1, x2, y, ev.hairpin, inkColor);
      });

      events.forEach((ev, i) => {
        const el = staveNotes[i]?.getSVGElement?.();
        if (!el) return;
        el.setAttribute('data-note-index', String(ev.index));
      });

      events.forEach((ev) => {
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
    events.forEach((ev) => {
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
            { x: 0, y: isCompact ? 12 : 16 },
            { x: 0, y: isCompact ? 12 : 16 }
          ]
        })
          .setContext(context)
          .draw();
      }
    });

    const svg = host.querySelector('svg');
    if (svg) {
      svg.style.maxWidth = shouldScroll ? 'none' : '100%';
      svg.style.display = 'block';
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
  }, [system, clef, keySignature, beatsPerBar, containerWidth, inkColor]);

  useEffect(() => {
    applyActiveNoteColors(hostRef.current, activeIndex, inkColor);
  }, [activeIndex, inkColor]);

  return (
    <div
      ref={(el) => {
        if (systemRef) systemRef.current = el;
      }}
      className={`bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border p-2 sm:p-3 overflow-x-auto transition-colors ${
        isActiveSystem
          ? 'border-amber-400/80 dark:border-amber-500/70'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 px-1.5 sm:px-2 mb-1">
        m.{system.startBar + 1}
      </div>
      <div ref={hostRef} className="select-none w-full" />
    </div>
  );
};

export default VexFlowSystem;