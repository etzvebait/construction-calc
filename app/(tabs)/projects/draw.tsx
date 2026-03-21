import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, Dimensions, TouchableOpacity, Pressable,
  Platform, TextInput, PanResponder, ScrollView,
} from 'react-native';
import Svg, { Line as SvgLine, Circle, Text as SvgText, Rect, G } from 'react-native-svg';
import { useLocalSearchParams } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { useUnits } from '../../../hooks/useUnits';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { useDatabase } from '../../../hooks/useDatabase';
import { getProject, getSketch, saveSketch } from '../../../lib/db/projects';
import { calculateStuds } from '../../../lib/calculators/studs';
import { usePresetsStore } from '../../../store/usePresetsStore';

const { width: SW, height: SH } = Dimensions.get('window');
const GRID = 20;

interface Seg { id: number; x1: number; y1: number; x2: number; y2: number; name?: string }

function lineLetter(index: number) { return String.fromCharCode(65 + (index % 26)); }
interface Pt { x: number; y: number }

interface StudLayout {
  id: number;
  wallLineId: number;
  studPositionsMm: number[];
  studThicknessMm: number;
  studDepthMm: number;
  ocSpacingMm: number;
  studCount: number;
}

function snap(v: number) { return Math.round(v / GRID) * GRID; }

function pointToSegDist(
  px: number, py: number,
  x1: number, y1: number, x2: number, y2: number
): number {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

type DrawMode = 'draw' | 'select' | 'pan';

// ── display helpers ──────────────────────────────────────────────────────────

function fmtWallLen(mm: number, isImperial: boolean) {
  if (isImperial) return `${(mm / 304.8).toFixed(2)} ft`;
  return `${(mm / 10).toFixed(1)} cm`;
}

// Convert mm to the display string for a lumber dimension (in or mm)
function fmtLumberDim(mm: number, isImperial: boolean) {
  return isImperial ? (mm / 25.4).toFixed(2) : String(Math.round(mm));
}

// Wall-length/height label
function wallUnit(isImperial: boolean) {
  return isImperial ? 'ft' : 'cm';
}

// Lumber W/D unit label
function lumberUnit(isImperial: boolean) {
  return isImperial ? 'in' : 'mm';
}

// OC spacing unit label
function ocUnit(isImperial: boolean) {
  return isImperial ? 'in' : 'mm';
}

// Parse wall-length input to mm
function parseWallMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 304.8 : v * 10; // ft→mm or cm→mm
}

// Parse lumber W/D input to mm
function parseLumberMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 25.4 : v; // in→mm or already mm
}

// Parse OC spacing input to mm
function parseOCMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 25.4 : v; // in→mm or already mm
}

export default function DrawScreen() {
  const { id: projectId } = useLocalSearchParams<{ id: string }>();
  const { db, isReady } = useDatabase();
  const { isImperial } = useUnits();
  const { defaultShowGrid } = useSettingsStore();
  const { imperialLumber, metricLumber, imperialOC, metricOC } = usePresetsStore();

  // Current unit system's presets
  const lumberPresets = isImperial ? imperialLumber : metricLumber;
  const ocPresets     = isImperial ? imperialOC     : metricOC;

  const [projectName, setProjectName] = useState('Sketch');

  useEffect(() => {
    if (!isReady || !projectId) return;
    getProject(db, projectId)
      .then(p => { if (p) setProjectName(p.name); })
      .catch(() => {});
  }, [db, isReady, projectId]);

  // ─── canvas state ─────────────────────────────────────────────────────────
  const [lines, setLines]             = useState<Seg[]>([]);
  const [drawStart, setDrawStart]     = useState<Pt | null>(null);
  const [cursor, setCursor]           = useState<Pt | null>(null);
  const [pendingId, setPendingId]     = useState<number | null>(null);
  const [lengthInput, setLengthInput] = useState('');
  const [hoveredId, setHoveredId]     = useState<number | null>(null);
  const [pan, setPan]                 = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid]       = useState(defaultShowGrid);
  const [gridScale, setGridScale]     = useState(1);
  const [gridScaleInput, setGridScaleInput] = useState('1');
  const [zoom, setZoom]               = useState(1);
  const [mode, setMode]               = useState<DrawMode>('draw');

  // ─── panel state ──────────────────────────────────────────────────────────
  const [showPanel, setShowPanel]           = useState(true);
  const [selectedLineId, setSelectedLineId] = useState<number | null>(null);
  const [studLayouts, setStudLayouts]       = useState<StudLayout[]>([]);

  // ─── line length panel inputs ────────────────────────────────────────────
  const [lineLengthInputs, setLineLengthInputs] = useState<Record<number, string>>({});

  // ─── shape tool state ─────────────────────────────────────────────────────
  const [showShapeModal, setShowShapeModal]     = useState(false);
  const [shapeType, setShapeType]               = useState<'square' | 'rectangle'>('rectangle');
  const [shapeWidthInput, setShapeWidthInput]   = useState('');
  const [shapeLengthInput, setShapeLengthInput] = useState('');

  // ─── stud panel inputs ────────────────────────────────────────────────────
  // Lumber: selectedLumberId picks a preset; custom inputs override
  const [selectedLumberId, setSelectedLumberId] = useState<string | null>(
    () => lumberPresets[0]?.id ?? null
  );
  const [customWidthInput, setCustomWidthInput] = useState('');
  const [customDepthInput, setCustomDepthInput] = useState('');

  // OC: selectedOCId picks a preset; custom input overrides
  const [selectedOCId, setSelectedOCId] = useState<string | null>(
    () => (lumberPresets.length > 1 ? ocPresets[1]?.id : ocPresets[0]?.id) ?? null
  );
  const [customOCInput, setCustomOCInput] = useState('');


  // ─── sync selection when unit system or presets change ───────────────────
  const prevIsImperial = useRef(isImperial);
  useEffect(() => {
    if (prevIsImperial.current === isImperial) return;
    prevIsImperial.current = isImperial;
    // Unit changed — reset to first preset of new system
    const newLP = isImperial ? imperialLumber : metricLumber;
    const newOP = isImperial ? imperialOC : metricOC;
    setSelectedLumberId(newLP[0]?.id ?? null);
    setSelectedOCId(newOP[1]?.id ?? newOP[0]?.id ?? null);
    setCustomWidthInput('');
    setCustomDepthInput('');
    setCustomOCInput('');
  }, [isImperial, imperialLumber, metricLumber, imperialOC, metricOC]);

  // Load saved sketch on mount
  useEffect(() => {
    if (!isReady || !projectId) return;
    getSketch(db, projectId)
      .then(json => {
        if (json) {
          const loaded: Seg[] = JSON.parse(json);
          setLines(loaded);
          const maxId = loaded.reduce((m, s) => Math.max(m, s.id), -1);
          idRef.current = maxId + 1;
        }
      })
      .catch(() => {});
  }, [db, isReady, projectId]);

  // Auto-save sketch with 1.5s debounce whenever lines change
  useEffect(() => {
    if (!isReady || !projectId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveSketch(db, projectId, JSON.stringify(lines)).catch(() => {});
    }, 1500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [lines, db, isReady, projectId]);

  // Flush pending save on unmount
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (projectId) {
        saveSketch(db, projectId, JSON.stringify(linesRef.current)).catch(() => {});
      }
    };
  }, []);

  // ─── canvas layout ────────────────────────────────────────────────────────
  const [canvasW, setCanvasW] = useState(SW);
  const [canvasH, setCanvasH] = useState(SH - 230);

  // ─── refs ─────────────────────────────────────────────────────────────────
  const idRef             = useRef(0);
  const studLayoutIdRef   = useRef(0);
  const saveTimer         = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linesRef          = useRef<Seg[]>([]);
  linesRef.current        = lines;
  const inputRef     = useRef<TextInput>(null);
  const modeRef      = useRef(mode);
  modeRef.current    = mode;
  const zoomRef      = useRef(zoom);
  zoomRef.current    = zoom;
  const nativePanRef = useRef({ lastDx: 0, lastDy: 0 });
  const webDragRef   = useRef<{
    startCX: number; startCY: number;
    startPX: number; startPY: number;
    moved: boolean;
  } | null>(null);

  const mmPerUnit  = isImperial ? 304.8 : 10;
  const mmPerPixel = (gridScale * mmPerUnit) / GRID;

  // ─── canvas helpers ───────────────────────────────────────────────────────

  function segMmVal(s: Seg) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    return Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
  }

  function mmToDisplayStr(mm: number) {
    return isImperial ? String(Math.round(mm / 304.8)) : String(Math.round(mm / 10));
  }

  function deleteLine(id: number) {
    setLines(prev => prev.filter(s => s.id !== id));
    setStudLayouts(prev => prev.filter(l => l.wallLineId !== id));
    setLineLengthInputs(prev => { const next = { ...prev }; delete next[id]; return next; });
    setSelectedLineId(prev => prev === id ? null : prev);
    setHoveredId(prev => prev === id ? null : prev);
  }

  function applyLength(id: number, raw: string) {
    const val = parseFloat(raw);
    if (isNaN(val) || val <= 0) return;
    const newPx = (val * mmPerUnit) / mmPerPixel;
    setLines(prev => prev.map(s => {
      if (s.id !== id) return s;
      const θ = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      return { ...s, x2: s.x1 + newPx * Math.cos(θ), y2: s.y1 + newPx * Math.sin(θ) };
    }));
  }

  function hitLineBody(wx: number, wy: number): Seg | null {
    for (const s of [...lines].reverse()) {
      if (pointToSegDist(wx, wy, s.x1, s.y1, s.x2, s.y2) < 10) return s;
    }
    return null;
  }

  // ─── edit actions ─────────────────────────────────────────────────────────

  const activeId = pendingId;

  function cancelEdit() {
    if (pendingId !== null) setLines(prev => prev.filter(s => s.id !== pendingId));
    setPendingId(null); setLengthInput('');
  }

  function confirmEdit(id: number) {
    applyLength(id, lengthInput);
    setPendingId(null); setLengthInput('');
  }

  // ─── tap handler ──────────────────────────────────────────────────────────

  function handleTap(wx: number, wy: number) {
    const m = modeRef.current;

    if (pendingId !== null) return;

    if (m === 'draw') {
      // If a line is actively being drawn, always complete it
      if (drawStart !== null) {
        const sx = snap(wx), sy = snap(wy);
        const id = idRef.current++;
        const dx = sx - drawStart.x, dy = sy - drawStart.y;
        const mm = Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
        setLines(prev => [...prev, { id, x1: drawStart.x, y1: drawStart.y, x2: sx, y2: sy }]);
        setDrawStart(null); setCursor(null);
        setLengthInput(mmToDisplayStr(mm));
        setPendingId(id);
        setTimeout(() => inputRef.current?.focus(), 60);
        return;
      }
      // Start new line from click point
      const sx = snap(wx), sy = snap(wy);
      setSelectedLineId(null);
      setDrawStart({ x: sx, y: sy });
    }

    if (m === 'select') {
      const hitSeg = hitLineBody(wx, wy);
      if (hitSeg) setSelectedLineId(hitSeg.id);
    }
  }

  // ─── web mouse handlers ───────────────────────────────────────────────────

  function webMouseDown(e: any) {
    webDragRef.current = {
      startCX: e.clientX, startCY: e.clientY,
      startPX: pan.x, startPY: pan.y, moved: false,
    };
  }

  function webMouseMove(e: any) {
    const rect = e.currentTarget?.getBoundingClientRect?.();
    if (!rect) return;
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const wx = sx / zoom + pan.x, wy = sy / zoom + pan.y;

    if (webDragRef.current) {
      const dx = e.clientX - webDragRef.current.startCX;
      const dy = e.clientY - webDragRef.current.startCY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        webDragRef.current.moved = true;
        setPan({ x: webDragRef.current.startPX - dx / zoom, y: webDragRef.current.startPY - dy / zoom });
        return;
      }
    }

    if (drawStart !== null && modeRef.current === 'draw') setCursor({ x: snap(wx), y: snap(wy) });

    const hov = lines.find(s => pointToSegDist(wx, wy, s.x1, s.y1, s.x2, s.y2) < 10);
    setHoveredId(hov?.id ?? null);
  }

  function webMouseUp(e: any) {
    const ref = webDragRef.current;
    webDragRef.current = null;
    if (!ref || ref.moved) return;
    const rect = e.currentTarget?.getBoundingClientRect?.();
    if (rect) handleTap((e.clientX - rect.left) / zoom + pan.x, (e.clientY - rect.top) / zoom + pan.y);
  }

  function webWheel(e: any) {
    e.preventDefault();
    const rect = e.currentTarget?.getBoundingClientRect?.();
    if (!rect) return;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const newZoom = Math.max(0.1, Math.min(20, zoom * factor));
    const wx = sx / zoom + pan.x;
    const wy = sy / zoom + pan.y;
    setZoom(newZoom);
    setPan({ x: wx - sx / newZoom, y: wy - sy / newZoom });
  }

  // ─── native PanResponder ──────────────────────────────────────────────────

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => modeRef.current === 'pan',
    onMoveShouldSetPanResponder:  () => modeRef.current === 'pan',
    onPanResponderGrant: () => { nativePanRef.current = { lastDx: 0, lastDy: 0 }; },
    onPanResponderMove: (_, gs) => {
      const ddx = gs.dx - nativePanRef.current.lastDx;
      const ddy = gs.dy - nativePanRef.current.lastDy;
      nativePanRef.current = { lastDx: gs.dx, lastDy: gs.dy };
      setPan(p => ({ x: p.x - ddx / zoomRef.current, y: p.y - ddy / zoomRef.current }));
    },
  }), []); // eslint-disable-line

  // ─── stud calc ────────────────────────────────────────────────────────────

  // studThicknessMm: from selected preset, or parse custom input
  const studThicknessMm = useMemo(() => {
    if (selectedLumberId && !customWidthInput) {
      const p = lumberPresets.find(x => x.id === selectedLumberId);
      if (p) return p.widthMm;
    }
    const v = parseLumberMm(customWidthInput, isImperial);
    return v > 0 ? v : (lumberPresets[0]?.widthMm ?? 38.1);
  }, [selectedLumberId, customWidthInput, lumberPresets, isImperial]);

  const studDepthMm = useMemo(() => {
    if (selectedLumberId && !customDepthInput) {
      const p = lumberPresets.find(x => x.id === selectedLumberId);
      if (p) return p.depthMm;
    }
    const v = parseLumberMm(customDepthInput, isImperial);
    return v > 0 ? v : (lumberPresets[0]?.depthMm ?? 88.9);
  }, [selectedLumberId, customDepthInput, lumberPresets, isImperial]);

  // ocSpacingMm: from selected preset, or parse custom input
  const ocSpacingMm = useMemo(() => {
    if (selectedOCId && !customOCInput) {
      const p = ocPresets.find(x => x.id === selectedOCId);
      if (p) return p.spacingMm;
    }
    const v = parseOCMm(customOCInput, isImperial);
    return v > 0 ? v : (ocPresets[0]?.spacingMm ?? 406.4);
  }, [selectedOCId, customOCInput, ocPresets, isImperial]);

  // wallLengthMm: always from selected line
  const wallLengthMm = useMemo(() => {
    if (selectedLineId !== null) {
      const sel = lines.find(l => l.id === selectedLineId);
      if (sel) {
        const dx = sel.x2 - sel.x1, dy = sel.y2 - sel.y1;
        return Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
      }
    }
    return 0;
  }, [selectedLineId, lines, mmPerPixel]);

  const studResult = useMemo(
    () => calculateStuds(wallLengthMm, studThicknessMm, ocSpacingMm),
    [wallLengthMm, studThicknessMm, ocSpacingMm]
  );

  function handlePlaceStuds() {
    if (selectedLineId === null || studResult.studCount < 2) return;

    const positions: number[] = [0];
    for (let i = 1; i < studResult.studCount - 1; i++) {
      positions.push(i * ocSpacingMm);
    }
    positions.push(wallLengthMm - studThicknessMm);

    const layout: StudLayout = {
      id: studLayoutIdRef.current++,
      wallLineId: selectedLineId,
      studPositionsMm: positions,
      studThicknessMm,
      studDepthMm,
      ocSpacingMm,
      studCount: studResult.studCount,
    };

    setStudLayouts(prev => [
      ...prev.filter(l => l.wallLineId !== selectedLineId),
      layout,
    ]);
  }

  function handleAddShape() {
    const wMm = parseWallMm(shapeWidthInput, isImperial);
    const lMm = shapeType === 'square' ? wMm : parseWallMm(shapeLengthInput, isImperial);
    if (wMm <= 0 || lMm <= 0) return;

    const wPx = wMm / mmPerPixel;
    const lPx = lMm / mmPerPixel;

    const cx = pan.x + canvasW / zoom / 2;
    const cy = pan.y + canvasH / zoom / 2;

    const x0 = snap(cx - wPx / 2), y0 = snap(cy - lPx / 2);
    const x1 = x0 + wPx, y1 = y0 + lPx;

    const newSegs: Seg[] = [
      { id: idRef.current++, x1: x0, y1: y0, x2: x1, y2: y0 },
      { id: idRef.current++, x1: x1, y1: y0, x2: x1, y2: y1 },
      { id: idRef.current++, x1: x1, y1: y1, x2: x0, y2: y1 },
      { id: idRef.current++, x1: x0, y1: y1, x2: x0, y2: y0 },
    ];

    setLines(prev => [...prev, ...newSegs]);
    setShowShapeModal(false);
    setShapeWidthInput('');
    setShapeLengthInput('');
  }

  function handleFitToScreen() {
    if (lines.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of lines) {
      minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
      minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
    }
    const pad = 40;
    const newZoom = Math.min((canvasW - pad * 2) / Math.max(maxX - minX, 1),
                             (canvasH - pad * 2) / Math.max(maxY - minY, 1), 20);
    setZoom(newZoom);
    setPan({ x: minX - pad / newZoom, y: minY - pad / newZoom });
  }

  function handleRotate(degrees: number) {
    if (lines.length === 0) return;
    let cx = 0, cy = 0;
    lines.forEach(s => { cx += s.x1 + s.x2; cy += s.y1 + s.y2; });
    cx /= lines.length * 2; cy /= lines.length * 2;
    const rad = (degrees * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    function rot(x: number, y: number) {
      const rx = x - cx, ry = y - cy;
      return { x: snap(cx + rx * cos - ry * sin), y: snap(cy + rx * sin + ry * cos) };
    }
    setLines(prev => prev.map(s => {
      const p1 = rot(s.x1, s.y1), p2 = rot(s.x2, s.y2);
      return { ...s, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
    }));
    setStudLayouts([]);
  }

  // ─── grid lines ───────────────────────────────────────────────────────────

  const gridLines = useMemo(() => {
    if (!showGrid) return null;
    const x0 = Math.floor(pan.x / GRID) * GRID;
    const y0 = Math.floor(pan.y / GRID) * GRID;
    const x1 = pan.x + canvasW + GRID, y1 = pan.y + canvasH + GRID;
    const els: React.ReactElement[] = [];
    for (let x = x0; x <= x1; x += GRID)
      els.push(<SvgLine key={`v${x}`} x1={x} y1={y0} x2={x} y2={y1}
        stroke={Colors.border} strokeWidth={0.5} />);
    for (let y = y0; y <= y1; y += GRID)
      els.push(<SvgLine key={`h${y}`} x1={x0} y1={y} x2={x1} y2={y}
        stroke={Colors.border} strokeWidth={0.5} />);
    return els;
  }, [pan.x, pan.y, showGrid, canvasW, canvasH]);

  // ─── opposite wall helper ─────────────────────────────────────────────────

  function findOppositeWall(wall: Seg, allLines: Seg[]): Seg | null {
    const dx = wall.x2 - wall.x1, dy = wall.y2 - wall.y1;
    const len = Math.sqrt(dx * dx + dy * dy); if (len < 1) return null;
    const ux = dx / len, uy = dy / len;
    let best: Seg | null = null, bestDist = Infinity;
    for (const seg of allLines) {
      if (seg.id === wall.id) continue;
      const dx2 = seg.x2 - seg.x1, dy2 = seg.y2 - seg.y1;
      const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2); if (len2 < 1) continue;
      const cross = Math.abs(ux * (dy2 / len2) - uy * (dx2 / len2));
      if (cross > 0.15) continue; // not parallel (> ~8.6°)
      const nx = -uy, ny = ux;
      const perpDist = Math.abs((seg.x1 - wall.x1) * nx + (seg.y1 - wall.y1) * ny);
      if (perpDist > 0 && perpDist < bestDist) { bestDist = perpDist; best = seg; }
    }
    return best;
  }

  // ─── SVG scene ────────────────────────────────────────────────────────────

  function renderScene(cw: number, ch: number) {
    return (
      <Svg width={cw} height={ch} viewBox={`${pan.x} ${pan.y} ${cw / zoom} ${ch / zoom}`}>
        {gridLines}

        {drawStart && cursor && modeRef.current === 'draw' && (
          <SvgLine
            x1={drawStart.x} y1={drawStart.y} x2={cursor.x} y2={cursor.y}
            stroke={Colors.primary} strokeWidth={1.5}
            strokeDasharray="6,4" strokeOpacity={0.7}
          />
        )}
        {drawStart && (
          <Circle cx={drawStart.x} cy={drawStart.y} r={5}
            fill={Colors.primary} stroke={Colors.text} strokeWidth={1} />
        )}

        {studLayouts.map(layout => {
          const wall = lines.find(s => s.id === layout.wallLineId);
          if (!wall) return null;
          const angleRad = Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1);
          const angleDeg = angleRad * 180 / Math.PI;
          const studThicknessPx = Math.max(3, layout.studThicknessMm / mmPerPixel);

          // Default: lumber depth only
          let studY = -(layout.studDepthMm / mmPerPixel);
          let studH = layout.studDepthMm / mmPerPixel;

          // If there's an opposite parallel wall, span to it
          const opposite = findOppositeWall(wall, lines);
          if (opposite) {
            const cosA = Math.cos(-angleRad), sinA = Math.sin(-angleRad);
            const relX = (opposite.x1 + opposite.x2) / 2 - (wall.x1 + wall.x2) / 2;
            const relY = (opposite.y1 + opposite.y2) / 2 - (wall.y1 + wall.y2) / 2;
            const localY = relX * sinA + relY * cosA;
            studY = Math.min(0, localY);
            studH = Math.abs(localY);
          }

          return (
            <G key={layout.id} transform={`translate(${wall.x1}, ${wall.y1}) rotate(${angleDeg})`}>
              {layout.studPositionsMm.map((posMm, idx) => (
                <Rect
                  key={idx}
                  x={posMm / mmPerPixel}
                  y={studY}
                  width={studThicknessPx}
                  height={studH}
                  fill={Colors.framing}
                  fillOpacity={0.35}
                  stroke={Colors.framing}
                  strokeWidth={1}
                />
              ))}
            </G>
          );
        })}

        {(() => {
          const cmx = lines.reduce((a, l) => a + (l.x1 + l.x2) / 2, 0) / (lines.length || 1);
          const cmy = lines.reduce((a, l) => a + (l.y1 + l.y2) / 2, 0) / (lines.length || 1);
          return lines.map((s, i) => {
          const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
          const labelW = 24;
          const labelH = 18;
          const isActive   = activeId === s.id;
          const isHov      = hoveredId === s.id;
          const isSelected = selectedLineId === s.id;
          const lineColor  = isActive ? Colors.area : isSelected ? Colors.framing : isHov ? Colors.primary : Colors.text;
          const pillFill   = isActive ? Colors.area : isSelected ? Colors.framing : isHov ? Colors.primary : 'rgba(0,0,0,0.72)';

          // Perpendicular offset for label
          const ldx = s.x2 - s.x1, ldy = s.y2 - s.y1;
          const llen = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
          let nx = -ldy / llen, ny = ldx / llen;
          const toCenter = (mx - cmx) * nx + (my - cmy) * ny;
          if (toCenter < 0) { nx = -nx; ny = -ny; }
          const lx = mx + nx * 15, ly = my + ny * 15;

          return (
            <G
              key={s.id}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  const m = modeRef.current;
                  if (m === 'select') {
                    setSelectedLineId(s.id);
                  }
                }
              }}
            >
              <SvgLine
                x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
                stroke={lineColor} strokeWidth={isHov || isActive || isSelected ? 2.5 : 2}
              />
              <Circle cx={s.x1} cy={s.y1} r={4} fill={lineColor} />
              <Circle cx={s.x2} cy={s.y2} r={4} fill={lineColor} />
              <Rect
                x={lx - labelW / 2} y={ly - labelH / 2}
                width={labelW} height={labelH} rx={4} fill={pillFill}
              />
              <SvgText
                x={lx} y={ly + 4}
                fill="#fff" fontSize={10} fontWeight="700" textAnchor="middle"
              >
                {lineLetter(i)}
              </SvgText>
            </G>
          );
        });
        })()}
      </Svg>
    );
  }

  // ─── right panel ──────────────────────────────────────────────────────────

  function renderPanel() {
    const lUnit = lumberUnit(isImperial);
    const oUnit = ocUnit(isImperial);

    const wUnitPanel = wallUnit(isImperial);

    return (
      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>

        {/* Lines */}
        <Text style={styles.panelSection}>LINES</Text>
        {lines.length === 0 ? (
          <Text style={styles.panelHint}>Draw lines on the canvas</Text>
        ) : (
          <View style={styles.resultsBlock}>
            {lines.map((s, i) => (
              <View key={s.id} style={[styles.lineRow, selectedLineId === s.id && styles.lineRowSelected]}>
                <Pressable
                  style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, gap: 6 }}
                  onPress={() => setSelectedLineId(s.id)}
                >
                  <Text style={styles.lineLetter}>{lineLetter(i)}</Text>
                  <TextInput
                    style={styles.lineLenInput}
                    value={lineLengthInputs[s.id] ?? mmToDisplayStr(segMmVal(s))}
                    onFocus={() => setLineLengthInputs(prev => ({ ...prev, [s.id]: mmToDisplayStr(segMmVal(s)) }))}
                    onChangeText={v => setLineLengthInputs(prev => ({ ...prev, [s.id]: v }))}
                    onEndEditing={() => {
                      const val = lineLengthInputs[s.id];
                      if (val !== undefined) applyLength(s.id, val);
                      setLineLengthInputs(prev => { const next = { ...prev }; delete next[s.id]; return next; });
                    }}
                    onSubmitEditing={() => {
                      const val = lineLengthInputs[s.id];
                      if (val !== undefined) applyLength(s.id, val);
                      setLineLengthInputs(prev => { const next = { ...prev }; delete next[s.id]; return next; });
                    }}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    returnKeyType="done"
                  />
                  <Text style={styles.lineUnit}>{wUnitPanel}</Text>
                </Pressable>
                <Pressable onPress={() => deleteLine(s.id)} style={styles.deleteBtn}>
                  <Text style={styles.deleteBtnText}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {lines.length > 0 && (
          <TouchableOpacity onPress={() => { setLines([]); setStudLayouts([]); setSelectedLineId(null); setHoveredId(null); setLineLengthInputs({}); }}>
            <Text style={{ color: '#ff4444', fontSize: 12, marginTop: 4 }}>Clear All</Text>
          </TouchableOpacity>
        )}

        {/* Lumber size */}
        <Text style={styles.panelSection}>LUMBER SIZE</Text>
        <View style={styles.presetRow}>
          {lumberPresets.map(p => (
            <TouchableOpacity
              key={p.id}
              style={[styles.presetBtn, selectedLumberId === p.id && !customWidthInput && styles.presetBtnOn]}
              onPress={() => {
                setSelectedLumberId(p.id);
                setCustomWidthInput('');
                setCustomDepthInput('');
              }}
            >
              <Text style={[styles.presetTxt, selectedLumberId === p.id && !customWidthInput && styles.presetTxtOn]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.inputPair}>
          <View style={styles.inputHalf}>
            <Text style={styles.inputLbl}>Width ({lUnit})</Text>
            <TextInput
              style={styles.panelInput}
              value={customWidthInput || (selectedLumberId
                ? fmtLumberDim(lumberPresets.find(p => p.id === selectedLumberId)?.widthMm ?? 0, isImperial)
                : '')}
              onChangeText={v => { setCustomWidthInput(v); setSelectedLumberId(null); }}
              keyboardType="decimal-pad"
              placeholder={fmtLumberDim(lumberPresets[0]?.widthMm ?? 38.1, isImperial)}
              placeholderTextColor={Colors.textMuted}
            />
          </View>
          <View style={styles.inputHalf}>
            <Text style={styles.inputLbl}>Depth ({lUnit})</Text>
            <TextInput
              style={styles.panelInput}
              value={customDepthInput || (selectedLumberId
                ? fmtLumberDim(lumberPresets.find(p => p.id === selectedLumberId)?.depthMm ?? 0, isImperial)
                : '')}
              onChangeText={v => { setCustomDepthInput(v); setSelectedLumberId(null); }}
              keyboardType="decimal-pad"
              placeholder={fmtLumberDim(lumberPresets[0]?.depthMm ?? 88.9, isImperial)}
              placeholderTextColor={Colors.textMuted}
            />
          </View>
        </View>

        {/* OC Spacing */}
        <Text style={styles.panelSection}>OC SPACING</Text>
        <View style={styles.presetRow}>
          {ocPresets.map(p => (
            <TouchableOpacity
              key={p.id}
              style={[styles.presetBtn, selectedOCId === p.id && !customOCInput && styles.presetBtnOn]}
              onPress={() => { setSelectedOCId(p.id); setCustomOCInput(''); }}
            >
              <Text style={[styles.presetTxt, selectedOCId === p.id && !customOCInput && styles.presetTxtOn]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.inputPair}>
          <View style={[styles.inputHalf, { flex: 1 }]}>
            <Text style={styles.inputLbl}>Custom ({oUnit})</Text>
            <TextInput
              style={styles.panelInput}
              value={customOCInput}
              onChangeText={v => { setCustomOCInput(v); setSelectedOCId(null); }}
              keyboardType="decimal-pad"
              placeholder="custom"
              placeholderTextColor={Colors.textMuted}
            />
          </View>
        </View>

        {/* Stud Results */}
        <Text style={styles.panelSection}>STUDS</Text>
        {selectedLineId !== null ? (
          <View style={styles.resultsBlock}>
            <View style={[styles.resultRow, styles.rowBorder]}>
              <Text style={styles.resultKey}>Count</Text>
              <Text style={[styles.resultVal, styles.resultAccent]}>{studResult.studCount}</Text>
            </View>
            <View style={[styles.resultRow, styles.rowBorder]}>
              <Text style={styles.resultKey}>Bays</Text>
              <Text style={styles.resultVal}>{studResult.bays}</Text>
            </View>
            <View style={[styles.resultRow, styles.rowBorder]}>
              <Text style={styles.resultKey}>OC Spacing</Text>
              <Text style={styles.resultVal}>
                {isImperial
                  ? `${(ocSpacingMm / 25.4).toFixed(1)} in`
                  : `${Math.round(ocSpacingMm)} mm`}
              </Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultKey}>Thickness</Text>
              <Text style={styles.resultVal}>
                {isImperial
                  ? `${(studThicknessMm / 25.4).toFixed(2)} in`
                  : `${Math.round(studThicknessMm)} mm`}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.panelHint}>Switch to ↖ mode and tap a line</Text>
        )}

        {/* Place Studs button */}
        {(() => {
          const selectedLayout = studLayouts.find(l => l.wallLineId === selectedLineId);
          const canPlace = wallLengthMm > 0 && studResult.studCount > 0;
          const lineSelected = selectedLineId !== null;
          return (
            <>
              {(canPlace || !lineSelected) && (
                <TouchableOpacity
                  style={[styles.placeStudsBtn, !lineSelected && styles.placeStudsBtnDim]}
                  onPress={lineSelected ? handlePlaceStuds : undefined}
                  activeOpacity={lineSelected ? 0.7 : 1}
                >
                  <Text style={[styles.placeStudsTxt, !lineSelected && styles.placeStudsTxtDim]}>
                    {selectedLayout ? 'Update' : 'Place on Line'}
                  </Text>
                </TouchableOpacity>
              )}
              {canPlace && !lineSelected && (
                <Text style={styles.panelHint}>Switch to ↖ mode and tap a line first</Text>
              )}
              {selectedLayout && (
                <>
                  <View style={styles.studConfirmRow}>
                    <Text style={styles.studConfirmTxt}>
                      ✓ {selectedLayout.studCount} studs placed
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setStudLayouts(prev => prev.filter(l => l.wallLineId !== selectedLineId))}
                  >
                    <Text style={styles.clearStudsTxt}>✗ Clear Studs</Text>
                  </TouchableOpacity>
                </>
              )}
            </>
          );
        })()}
      </ScrollView>
    );
  }

  // ─── render ───────────────────────────────────────────────────────────────

  const wUnit = wallUnit(isImperial);
  const webCursor = mode === 'draw' ? (drawStart ? 'crosshair' : 'default') : mode === 'select' ? 'pointer' : 'grab';

  return (
    <View style={styles.container}>
      <HeaderBar title={projectName} showBack />

      {/* Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.scaleRow}>
          <Text style={styles.scaleLbl}>1g=</Text>
          <TextInput
            style={styles.scaleInput}
            value={gridScaleInput}
            onChangeText={text => {
              setGridScaleInput(text);
              const v = parseFloat(text);
              if (!isNaN(v) && v > 0) setGridScale(v);
            }}
            keyboardType="decimal-pad"
            selectTextOnFocus
          />
          <Text style={styles.scaleLbl}>{wUnit}</Text>
        </View>

        <TouchableOpacity
          style={[styles.toolBtn, showGrid && styles.toolBtnOn]}
          onPress={() => setShowGrid(v => !v)}
        >
          <Text style={[styles.toolBtnTxt, showGrid && styles.toolBtnTxtOn]}>#</Text>
        </TouchableOpacity>

        <View style={styles.modeWrap}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'draw' && styles.modeBtnOn]}
            onPress={() => { setMode('draw'); setDrawStart(null); setCursor(null); }}
          >
            <Text style={styles.modeTxt}>✏</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'select' && styles.modeBtnOn]}
            onPress={() => { setMode('select'); setDrawStart(null); setCursor(null); }}
          >
            <Text style={styles.modeTxt}>↖</Text>
          </TouchableOpacity>
          {Platform.OS !== 'web' && (
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'pan' && styles.modeBtnOn]}
              onPress={() => { setMode('pan'); setDrawStart(null); setCursor(null); }}
            >
              <Text style={styles.modeTxt}>✋</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.zoomWrap}>
          <TouchableOpacity style={styles.zoomBtn}
            onPress={() => setZoom(z => Math.min(20, z * 1.25))}>
            <Text style={styles.zoomTxt}>+</Text>
          </TouchableOpacity>
          <Text style={styles.zoomLbl}>{Math.round(zoom * 100)}%</Text>
          <TouchableOpacity style={styles.zoomBtn}
            onPress={() => setZoom(z => Math.max(0.1, z / 1.25))}>
            <Text style={styles.zoomTxt}>−</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.toolBtn, showShapeModal && styles.toolBtnOn]}
          onPress={() => setShowShapeModal(v => !v)}
        >
          <Text style={[styles.toolBtnTxt, showShapeModal && styles.toolBtnTxtOn]}>□ Shape</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toolBtn, showPanel && styles.toolBtnOn]}
          onPress={() => setShowPanel(v => !v)}
        >
          <Text style={[styles.toolBtnTxt, showPanel && styles.toolBtnTxtOn]}>≡ Panel</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.resetBtn}
          onPress={() => {
            setLines([]); setDrawStart(null); setCursor(null);
            setPan({ x: 0, y: 0 }); setPendingId(null);
            setLengthInput(''); setSelectedLineId(null);
            setStudLayouts([]);
            setZoom(1);
          }}
        >
          <Text style={styles.resetTxt}>Reset</Text>
        </TouchableOpacity>
      </View>

      {/* Main row */}
      <View style={styles.mainRow}>
        {/* Canvas */}
        <View
          style={[styles.canvasContainer, showPanel && styles.canvasWithPanel]}
          onLayout={e => {
            setCanvasW(e.nativeEvent.layout.width);
            setCanvasH(e.nativeEvent.layout.height);
          }}
        >
          {/* Length edit overlay */}
          {activeId !== null && (
            <View style={styles.editOverlay}>
              <Text style={styles.editLbl}>
                {'✎  Set line length'}
              </Text>
              <View style={styles.editRow}>
                <TextInput
                  ref={inputRef}
                  style={styles.editInput}
                  value={lengthInput}
                  onChangeText={setLengthInput}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  autoFocus
                  returnKeyType="done"
                  blurOnSubmit={false}
                  onSubmitEditing={() => confirmEdit(activeId)}
                />
                <Text style={styles.editUnit}>{wUnit}</Text>
                <TouchableOpacity style={styles.confirmBtn} onPress={() => confirmEdit(activeId)}>
                  <Text style={styles.confirmTxt}>✓</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.cancelBtn} onPress={cancelEdit}>
                  <Text style={styles.cancelTxt}>✗</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {showShapeModal && (
            <View style={styles.shapeOverlay}>
              <Text style={styles.editLbl}>ADD SHAPE</Text>

              <View style={styles.shapeTypeRow}>
                {(['rectangle', 'square'] as const).map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.shapeTypeBtn, shapeType === t && styles.shapeTypeBtnOn]}
                    onPress={() => { setShapeType(t); setShapeWidthInput(''); setShapeLengthInput(''); }}
                  >
                    <Text style={[styles.shapeTypeTxt, shapeType === t && styles.shapeTypeTxtOn]}>
                      {t === 'rectangle' ? 'Rectangle' : 'Square'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.shapeDiagram}>
                <Svg width={140} height={90}>
                  {shapeType === 'rectangle' ? (
                    <>
                      <Rect x={10} y={10} width={120} height={70} fill="none"
                        stroke={Colors.primary} strokeWidth={2} />
                      <SvgLine x1={10} y1={88} x2={130} y2={88} stroke={Colors.textSecondary} strokeWidth={1} />
                      <SvgText x={70} y={85} fill={Colors.textSecondary} fontSize={9} textAnchor="middle">Width</SvgText>
                      <SvgLine x1={2} y1={10} x2={2} y2={80} stroke={Colors.textSecondary} strokeWidth={1} />
                      <SvgText x={8} y={50} fill={Colors.textSecondary} fontSize={9} textAnchor="start"
                        transform="rotate(-90, 8, 50)">Length</SvgText>
                    </>
                  ) : (
                    <>
                      <Rect x={20} y={10} width={100} height={70} fill="none"
                        stroke={Colors.primary} strokeWidth={2} />
                      <SvgLine x1={20} y1={88} x2={120} y2={88} stroke={Colors.textSecondary} strokeWidth={1} />
                      <SvgText x={70} y={85} fill={Colors.textSecondary} fontSize={9} textAnchor="middle">Side</SvgText>
                    </>
                  )}
                </Svg>
              </View>

              <View style={styles.editRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLbl}>Width ({wallUnit(isImperial)})</Text>
                  <TextInput
                    style={styles.editInput}
                    value={shapeWidthInput}
                    onChangeText={setShapeWidthInput}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                  />
                </View>
                {shapeType === 'rectangle' && (
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={styles.inputLbl}>Length ({wallUnit(isImperial)})</Text>
                    <TextInput
                      style={styles.editInput}
                      value={shapeLengthInput}
                      onChangeText={setShapeLengthInput}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                    />
                  </View>
                )}
              </View>

              <View style={[styles.editRow, { marginTop: 10 }]}>
                <TouchableOpacity style={[styles.confirmBtn, { flex: 1 }]} onPress={handleAddShape}>
                  <Text style={styles.confirmTxt}>Add to Sketch</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.cancelBtn, { marginLeft: 8 }]}
                  onPress={() => setShowShapeModal(false)}>
                  <Text style={styles.cancelTxt}>✗</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {Platform.OS === 'web' ? (
            <div
              style={{
                width: '100%', height: '100%',
                cursor: webCursor,
                userSelect: 'none', overflow: 'hidden',
              } as any}
              onMouseDown={webMouseDown}
              onMouseMove={webMouseMove}
              onMouseUp={webMouseUp}
              onWheel={webWheel}
              onMouseLeave={() => { webDragRef.current = null; setHoveredId(null); }}
            >
              {renderScene(canvasW, canvasH)}
            </div>
          ) : (
            <View style={{ flex: 1 }} {...panResponder.panHandlers}>
              {(mode === 'draw' || mode === 'select') ? (
                <TouchableOpacity
                  activeOpacity={1}
                  style={StyleSheet.absoluteFillObject}
                  onPress={e => {
                    const { locationX, locationY } = e.nativeEvent;
                    handleTap(locationX / zoom + pan.x, locationY / zoom + pan.y);
                  }}
                >
                  {renderScene(canvasW, canvasH)}
                </TouchableOpacity>
              ) : (
                renderScene(canvasW, canvasH)
              )}
            </View>
          )}
        </View>

        {showPanel && renderPanel()}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  toolbar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 8,
    gap: 8, flexWrap: 'wrap',
    backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  scaleRow: { flexDirection: 'row', alignItems: 'center' },
  scaleLbl: { color: Colors.textSecondary, fontSize: 12 },
  scaleInput: {
    color: Colors.text, fontSize: 13, fontWeight: '600',
    backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3,
    width: 44, textAlign: 'center',
  },
  toolBtn: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  toolBtnOn:    { borderColor: Colors.primary, backgroundColor: Colors.surfaceElevated },
  toolBtnTxt:   { color: Colors.textMuted, fontSize: 12, fontWeight: '600' },
  toolBtnTxtOn: { color: Colors.primary },
  modeWrap: {
    flexDirection: 'row', borderRadius: 6, overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.border,
  },
  modeBtn:    { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: Colors.surface },
  modeBtnOn:  { backgroundColor: Colors.surfaceElevated },
  modeTxt:    { fontSize: 14 },
  resetBtn: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6,
    borderWidth: 1, borderColor: Colors.border,
  },
  resetTxt: { color: Colors.textMuted, fontSize: 12, fontWeight: '600' },
  zoomWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  zoomBtn:  { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: Colors.surface },
  zoomTxt:  { color: Colors.text, fontSize: 14, fontWeight: '700' },
  zoomLbl:  { color: Colors.textSecondary, fontSize: 11, fontWeight: '600', paddingHorizontal: 6, backgroundColor: Colors.surface },

  mainRow: { flex: 1, flexDirection: 'row' },
  canvasContainer: { flex: 1, position: 'relative', overflow: 'hidden' },
  canvasWithPanel: { flex: 3 },

  editOverlay: {
    position: 'absolute', top: 12, left: '5%', right: '5%', zIndex: 20,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, elevation: 12,
  },
  editLbl: {
    color: Colors.textSecondary, fontSize: 12, fontWeight: '700',
    marginBottom: 8, letterSpacing: 0.3,
  },
  editRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editInput: {
    flex: 1, color: Colors.text, fontSize: 20, fontWeight: '700',
    backgroundColor: Colors.background,
    borderWidth: 1.5, borderColor: Colors.primary,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
  },
  editUnit:    { color: Colors.textSecondary, fontSize: 14, fontWeight: '600', minWidth: 20 },
  confirmBtn: {
    width: 38, height: 38, borderRadius: 8,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  confirmTxt: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cancelBtn: {
    width: 38, height: 38, borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelTxt: { color: Colors.textSecondary, fontSize: 16, fontWeight: '800' },

  panel: {
    flex: 2, backgroundColor: Colors.surface,
    borderLeftWidth: 1, borderLeftColor: Colors.border,
  },
  panelContent: { padding: 12, paddingBottom: 32 },
  panelSection: {
    color: Colors.textMuted, fontSize: 10, fontWeight: '700',
    letterSpacing: 1.2, marginTop: 14, marginBottom: 6,
  },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  presetBtn: {
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
    backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border,
  },
  presetBtnOn: { borderColor: Colors.primary, backgroundColor: Colors.surfaceElevated },
  presetTxt:   { color: Colors.textMuted, fontSize: 12, fontWeight: '600' },
  presetTxtOn: { color: Colors.primary },
  inputPair: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  inputHalf: { flex: 1 },
  inputLbl: { color: Colors.textMuted, fontSize: 10, fontWeight: '600', marginBottom: 3 },
  panelInput: {
    color: Colors.text, fontSize: 14, fontWeight: '600',
    backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5,
  },
  autoWall: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 8, padding: 10, marginBottom: 4,
    borderWidth: 1, borderColor: Colors.framing,
  },
  autoWallVal:  { color: Colors.text, fontSize: 16, fontWeight: '700' },
  autoWallHint: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  clearSel:     { color: Colors.error, fontSize: 11, marginTop: 6, fontWeight: '700' },
  resultsBlock: {
    backgroundColor: Colors.background,
    borderRadius: 8, padding: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  resultKey:    { color: Colors.textSecondary, fontSize: 13 },
  resultVal:    { color: Colors.text, fontSize: 13, fontWeight: '700' },
  resultAccent: { color: Colors.framing, fontSize: 15 },
  panelHint: {
    color: Colors.textMuted, fontSize: 11, marginTop: 10,
    fontStyle: 'italic', textAlign: 'center',
  },
  placeStudsBtn: {
    marginTop: 10, paddingVertical: 9, paddingHorizontal: 12,
    borderRadius: 8, backgroundColor: Colors.framing, alignItems: 'center',
  },
  placeStudsBtnDim: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1, borderColor: Colors.border,
  },
  placeStudsTxt:    { color: '#fff', fontSize: 13, fontWeight: '700' },
  placeStudsTxtDim: { color: Colors.textMuted },
  studConfirmRow: {
    marginTop: 8, padding: 8, borderRadius: 6,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1, borderColor: Colors.success, alignItems: 'center',
  },
  studConfirmTxt:  { color: Colors.success, fontSize: 12, fontWeight: '700' },
  clearStudsTxt: {
    color: Colors.error, fontSize: 11, marginTop: 6,
    fontWeight: '700', textAlign: 'center',
  },
  shapeOverlay: {
    position: 'absolute', top: 12, left: '5%', right: '5%', zIndex: 20,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, elevation: 12,
  },
  shapeTypeRow:   { flexDirection: 'row', gap: 8, marginBottom: 10 },
  shapeTypeBtn:   {
    flex: 1, paddingVertical: 6, borderRadius: 6, borderWidth: 1,
    borderColor: Colors.border, alignItems: 'center', backgroundColor: Colors.background,
  },
  shapeTypeBtnOn: { borderColor: Colors.primary, backgroundColor: Colors.surfaceElevated },
  shapeTypeTxt:   { color: Colors.textMuted, fontSize: 13, fontWeight: '600' },
  shapeTypeTxtOn: { color: Colors.primary },
  lineRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 6,
  },
  lineRowSelected: { backgroundColor: Colors.surfaceElevated, borderRadius: 6 },
  lineLetter: { color: Colors.primary, fontSize: 14, fontWeight: '700', width: 20, textAlign: 'center' },
  lineLenInput: {
    flex: 1, minWidth: 0, color: Colors.text, fontSize: 14, fontWeight: '600',
    backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, textAlign: 'right',
  },
  lineUnit: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', width: 22, flexShrink: 0 },
  deleteBtn: { marginLeft: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,60,60,0.15)', alignItems: 'center' as const, justifyContent: 'center' as const, flexShrink: 0 },
  deleteBtnText: { color: '#ff4444', fontSize: 16, fontWeight: '700' as const },
  shapeDiagram:   {
    alignItems: 'center', marginBottom: 10, backgroundColor: Colors.background,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.border, padding: 4,
  },
});
