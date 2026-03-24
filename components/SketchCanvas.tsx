import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, Dimensions, TouchableOpacity, Pressable,
  Platform, TextInput, PanResponder, ScrollView, Alert,
} from 'react-native';
import Svg, { Line as SvgLine, Circle, Text as SvgText, Rect, G, Path } from 'react-native-svg';
import { Colors } from '../constants/colors';
import { HeaderBar } from './layout/HeaderBar';
import { useUnits } from '../hooks/useUnits';
import { useSettingsStore } from '../store/useSettingsStore';
import { useDatabase } from '../hooks/useDatabase';
import { getProject, getSketch, saveSketch } from '../lib/db/projects';
import { calculateStuds } from '../lib/calculators/studs';
import { usePresetsStore } from '../store/usePresetsStore';
import { mm2ToFt2, mm2ToM2 } from '../lib/units/conversions';

const { width: SW, height: SH } = Dimensions.get('window');
const GRID = 20;

interface Seg { id: number; x1: number; y1: number; x2: number; y2: number; name?: string; lumberWidthMm?: number; lumberDepthMm?: number; lumberLabel?: string }
interface Pt { x: number; y: number }

function lineLetter(index: number) { return String.fromCharCode(65 + (index % 26)); }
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

interface StudLayout {
  id: number;
  wallLineId: number;
  targetLineId: number;
  wallName?: string;
  targetName?: string;
  studPositionsMm: number[];
  studLengthsMm: number[];
  studThicknessMm: number;
  studDepthMm: number;
  ocSpacingMm: number;
  actualOcMm: number;
  studCount: number;
  wallBeamDepthMm: number;
  targetBeamDepthMm: number;
  wallBeamWidthMm: number;
  targetBeamWidthMm: number;
  spacingMode: 'even' | 'standard';
  crossingLineCount: number;
  studLumberLabel?: string;
  perStudWidthsMm?: number[];
  perStudDepthsMm?: number[];
  perStudLabels?: string[];
}

interface PendingStudPlacement {
  wallId: number;
  targetId: number;
  mode: 'even' | 'standard';
  positions: number[];
  lengths: number[];
  actualOcMm: number;
  crossingLineCount: number;
  allSameMaterial: boolean;
  lumberId: string | null;
  lumberWidthMm: number;
  lumberDepthMm: number;
  lumberLabel: string;
  perStudMaterials: { widthMm: number; depthMm: number; label: string }[];
  currentStudIndex: number;    // for per-stud mode: which stud we're defining
  wallBeamDepthMm: number;
  targetBeamDepthMm: number;
  wallBeamWidthMm: number;
  targetBeamWidthMm: number;
  wallName: string;
  targetName: string;
}

interface Shape {
  id: number;
  name: string;       // "Shape 1" default, tap to rename
  lineIds: number[];  // Seg IDs forming this closed loop
}

interface ShapeSettings {
  selectedLumberId: string | null;
  customWidthInput: string;
  customDepthInput: string;
  selectedOCId: string | null;
  customOCInput: string;
  spacingMode: 'even' | 'standard';
}

type DrawMode = 'draw' | 'build' | 'pan';

// ── display helpers ──────────────────────────────────────────────────────────

function fmtWallLen(mm: number, isImperial: boolean) {
  if (isImperial) return `${(mm / 304.8).toFixed(2)} ft`;
  return `${(mm / 10).toFixed(1)} cm`;
}

function fmtLumberDim(mm: number, isImperial: boolean) {
  return isImperial ? (mm / 25.4).toFixed(2) : String(Math.round(mm));
}

function wallUnit(isImperial: boolean) {
  return isImperial ? 'ft' : 'cm';
}

function lumberUnit(isImperial: boolean) {
  return isImperial ? 'in' : 'mm';
}

function ocUnit(isImperial: boolean) {
  return isImperial ? 'in' : 'mm';
}

function parseWallMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 304.8 : v * 10;
}

function parseLumberMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 25.4 : v;
}

function parseOCMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 25.4 : v;
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface SketchCanvasProps {
  projectId?: string;
  title: string;
  showBack?: boolean;
}

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  if (Platform.OS === 'web') {
    return React.createElement('div', { title: label, style: { display: 'contents' } }, children);
  }
  return <>{children}</>;
}

export default function SketchCanvas({ projectId, title, showBack = false }: SketchCanvasProps) {
  const { isImperial } = useUnits();
  const { defaultShowGrid } = useSettingsStore();
  const { db, isReady } = useDatabase();
  const { imperialLumber, metricLumber, imperialOC, metricOC } = usePresetsStore();

  const lumberPresets = isImperial ? imperialLumber : metricLumber;
  const ocPresets     = isImperial ? imperialOC     : metricOC;

  // Initialize stud material from first preset
  useEffect(() => {
    if (lumberPresets.length > 0 && !studMaterialId) {
      const p = lumberPresets[0];
      setStudMaterialId(p.id);
      setStudMaterialLabel(p.label);
      setStudMaterialWidthMm(p.widthMm);
      setStudMaterialDepthMm(p.depthMm);
    }
  }, [lumberPresets]);

  const [displayTitle, setDisplayTitle] = useState(title);

  // Load project name if projectId provided
  useEffect(() => {
    if (!projectId || !isReady) { setDisplayTitle(title); return; }
    getProject(db, projectId)
      .then(p => { if (p) setDisplayTitle(p.name); })
      .catch(() => {});
  }, [db, isReady, projectId, title]);

  // ─── canvas state ─────────────────────────────────────────────────────────
  const [lines, setLines]             = useState<Seg[]>([]);
  const [drawStart, setDrawStart]     = useState<Pt | null>(null);
  const [cursor, setCursor]           = useState<Pt | null>(null);
  const [pendingId, setPendingId]     = useState<number | null>(null);
  const [editingId, setEditingId]     = useState<number | null>(null);
  const [lengthInput, setLengthInput] = useState('');
  const [pendingLumberId, setPendingLumberId] = useState<string | null>(null);
  const lastUsedLumberIdRef = useRef<string | null>(null);
  const [hoveredId, setHoveredId]     = useState<number | null>(null);
  const [pan, setPan]                 = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid]       = useState(defaultShowGrid);
  const [gridScale, setGridScale]     = useState(25);
  const [gridScaleInput, setGridScaleInput] = useState('25');
  const [zoom, setZoom]               = useState(1);
  const [fitted, setFitted]           = useState(false);
  const [mode, setMode]               = useState<DrawMode>('draw');

  // ─── undo / redo ────────────────────────────────────────────────────────
  const [history, setHistory] = useState<{ lines: Seg[]; studLayouts: StudLayout[] }[]>([]);
  const [future, setFuture]   = useState<{ lines: Seg[]; studLayouts: StudLayout[] }[]>([]);
  const [showAngles, setShowAngles] = useState(false);
  const [angleVisibleLines, setAngleVisibleLines] = useState<Set<number>>(new Set());
  const [orthoLock, setOrthoLock] = useState(false);
  const [shapeAreaVisible, setShapeAreaVisible] = useState<Set<number>>(new Set());
  const shiftHeld = useRef(false);

  // ─── endpoint context menu & move mode ──────────────────────────────────
  const [endpointMenu, setEndpointMenu] = useState<{
    lineId: number; end: 'start' | 'end'; wx: number; wy: number;
  } | null>(null);
  const [movingEndpoint, setMovingEndpoint] = useState<{
    lineId: number; end: 'start' | 'end';
  } | null>(null);
  // ─── line/shape context menu & move/rotate ────────────────────────────
  const [lineContextMenu, setLineContextMenu] = useState<{
    lineId: number; shapeId: number | null; wx: number; wy: number;
  } | null>(null);
  const [movingLine, setMovingLine] = useState<{
    lineId: number; anchorX: number; anchorY: number;
    origX1: number; origY1: number; origX2: number; origY2: number;
  } | null>(null);
  const [movingShape, setMovingShape] = useState<{
    shapeId: number; anchorX: number; anchorY: number;
    origLines: { id: number; x1: number; y1: number; x2: number; y2: number }[];
  } | null>(null);
  const [rotatingLine, setRotatingLine] = useState<{
    lineId: number; cx: number; cy: number;
    origX1: number; origY1: number; origX2: number; origY2: number;
    anchorAngle: number;
  } | null>(null);
  const [rotatingShape, setRotatingShape] = useState<{
    shapeId: number; cx: number; cy: number;
    origLines: { id: number; x1: number; y1: number; x2: number; y2: number }[];
    anchorAngle: number;
  } | null>(null);

  // ─── line point picker ──────────────────────────────────────────────────
  const [linePointPicker, setLinePointPicker] = useState<{
    lineId: number; wx: number; wy: number;
  } | null>(null);
  const [linePointInput, setLinePointInput] = useState('');

  function pushHistory(currentLines: Seg[]) {
    setHistory(prev => [...prev.slice(-50), { lines: currentLines, studLayouts }]);
    setFuture([]);
  }

  // ─── panel state (project only) ─────────────────────────────────────────
  const [showPanel, setShowPanel]           = useState(!!projectId);
  const [selectedLineId, setSelectedLineId] = useState<number | null>(null);
  const [studLayouts, setStudLayouts]       = useState<StudLayout[]>([]);
  const [pickingStudTarget, setPickingStudTarget] = useState(false);
  const [spacingMode, setSpacingMode]      = useState<'even' | 'standard'>('even');
  const [pendingStuds, setPendingStuds]    = useState<PendingStudPlacement | null>(null);
  const [studMaterialStep, setStudMaterialStep] = useState(false);
  const [studSpacingStep, setStudSpacingStep] = useState(false);
  const [studMaterialMode, setStudMaterialMode] = useState<'all' | 'perStud'>('all');
  const [studMaterialId, setStudMaterialId]     = useState<string | null>(null);
  const [studMaterialLabel, setStudMaterialLabel] = useState('');
  const [studMaterialWidthMm, setStudMaterialWidthMm] = useState(0);
  const [studMaterialDepthMm, setStudMaterialDepthMm] = useState(0);

  // ─── line length panel inputs ────────────────────────────────────────────
  const [lineLengthInputs, setLineLengthInputs] = useState<Record<number, string>>({});

  // ─── shape tool state ─────────────────────────────────────────────────────
  // ─── shape tree state ──────────────────────────────────────────────────────
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [expandedShapes, setExpandedShapes] = useState<Set<number>>(new Set());
  const [expandedLines, setExpandedLines] = useState<Set<number>>(new Set());
  const [editingLumberId, setEditingLumberId] = useState<number | null>(null);
  const [editingShapeName, setEditingShapeName] = useState<number | null>(null);
  const [hiddenShapeNames, setHiddenShapeNames] = useState<Set<number>>(new Set());
  const [hiddenShapeLines, setHiddenShapeLines] = useState<Set<number>>(new Set());
  const [hiddenLineLetters, setHiddenLineLetters] = useState<Set<number>>(new Set());
  const shapeIdRef = useRef(0);
  const letterRef = useRef(0);
  const [shapeSettingsMap, setShapeSettingsMap] = useState<Record<number, ShapeSettings>>({});
  const loadingSettingsRef = useRef(false);

  const [showShapeModal, setShowShapeModal]     = useState(false);
  const [shapeType, setShapeType]               = useState<'square' | 'rectangle'>('rectangle');
  const [shapeWidthInput, setShapeWidthInput]   = useState('');
  const [shapeLengthInput, setShapeLengthInput] = useState('');

  // ─── stud panel inputs ────────────────────────────────────────────────────
  const [selectedLumberId, setSelectedLumberId] = useState<string | null>(
    () => lumberPresets[0]?.id ?? null
  );
  const [customWidthInput, setCustomWidthInput] = useState('');
  const [customDepthInput, setCustomDepthInput] = useState('');

  const [selectedOCId, setSelectedOCId] = useState<string | null>(
    () => (lumberPresets.length > 1 ? ocPresets[1]?.id : ocPresets[0]?.id) ?? null
  );
  const [customOCInput, setCustomOCInput] = useState('');

  // ─── sync selection when unit system or presets change ───────────────────
  const prevIsImperial = useRef(isImperial);
  useEffect(() => {
    if (prevIsImperial.current === isImperial) return;
    prevIsImperial.current = isImperial;
    const newLP = isImperial ? imperialLumber : metricLumber;
    const newOP = isImperial ? imperialOC : metricOC;
    setSelectedLumberId(newLP[0]?.id ?? null);
    setSelectedOCId(newOP[1]?.id ?? newOP[0]?.id ?? null);
    setCustomWidthInput('');
    setCustomDepthInput('');
    setCustomOCInput('');
  }, [isImperial, imperialLumber, metricLumber, imperialOC, metricOC]);

  // ─── DB persistence (project only) ──────────────────────────────────────
  useEffect(() => {
    if (!isReady || !projectId) return;
    getSketch(db, projectId)
      .then(json => {
        if (json) {
          const parsed = JSON.parse(json);
          // Backward compat: old format is just Seg[]
          let loadedLines: Seg[];
          let loadedStudLayouts: StudLayout[] = [];
          if (Array.isArray(parsed)) {
            loadedLines = parsed;
          } else {
            loadedLines = parsed.lines ?? [];
            loadedStudLayouts = parsed.studLayouts ?? [];
          }
          setLines(loadedLines);
          setStudLayouts(loadedStudLayouts);
          const maxId = loadedLines.reduce((m, s) => Math.max(m, s.id), -1);
          idRef.current = maxId + 1;
          // Existing project defaults: build mode, panel open, fit to screen
          if (loadedLines.length > 0) {
            setMode('build');
            setShowPanel(true);
            // Fit to screen using loaded data directly (state not committed yet)
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const s of loadedLines) {
              minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
              minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
            }
            const pad = 80;
            const bboxW = maxX - minX, bboxH = maxY - minY;
            const w = canvasW || 800, h = canvasH || 600;
            const fitZoom = Math.min(
              (w - pad * 2) / Math.max(bboxW, 1),
              (h - pad * 2) / Math.max(bboxH, 1),
              20
            ) * 0.85;
            const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
            setPan({ x: cx - (w / fitZoom) / 2, y: cy - (h / fitZoom) / 2 });
            setZoom(fitZoom);
            setFitted(true);
          }
        }
      })
      .catch(() => {});
  }, [db, isReady, projectId]);

  useEffect(() => {
    if (!isReady || !projectId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveSketch(db, projectId, JSON.stringify({ lines, studLayouts })).catch(() => {});
    }, 1500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [lines, studLayouts, db, isReady, projectId]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (projectId) {
        saveSketch(db, projectId, JSON.stringify({ lines: linesRef.current, studLayouts: studLayoutsRef.current })).catch(() => {});
      }
    };
  }, []);

  // ─── shape detection ──────────────────────────────────────────────────────
  useEffect(() => {
    const detected = findClosedLoops(lines);
    setShapes(prev => {
      const prevByKey = new Map<string, Shape>();
      for (const s of prev) prevByKey.set([...s.lineIds].sort().join(','), s);

      const newShapes: Shape[] = [];
      for (const loop of detected) {
        const key = [...loop.lineIds].sort().join(',');
        const existing = prevByKey.get(key);
        if (existing) {
          newShapes.push(existing);
        } else {
          newShapes.push({
            id: shapeIdRef.current++,
            name: `Shape ${shapeIdRef.current}`,
            lineIds: loop.lineIds,
          });
        }
      }
      // Prune shapeSettingsMap for removed shapes
      const newIds = new Set(newShapes.map(s => s.id));
      setShapeSettingsMap(prev => {
        const pruned: Record<number, ShapeSettings> = {};
        for (const key in prev) {
          if (newIds.has(Number(key))) pruned[key] = prev[key];
        }
        return Object.keys(pruned).length === Object.keys(prev).length ? prev : pruned;
      });

      return newShapes;
    });
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── clean up orphaned stud layouts when lines change ─────────────────────
  useEffect(() => {
    const lineIds = new Set(lines.map(l => l.id));
    setStudLayouts(prev => {
      const cleaned = prev.filter(l => lineIds.has(l.wallLineId) && lineIds.has(l.targetLineId));
      return cleaned.length === prev.length ? prev : cleaned;
    });
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── tree data ───────────────────────────────────────────────────────────
  const treeData = useMemo(() => {
    const groupedIds = new Set(shapes.flatMap(s => s.lineIds));
    const ungrouped = lines.filter(l => !groupedIds.has(l.id));
    return { shapes, ungrouped };
  }, [shapes, lines]);

  const hiddenLineIds = useMemo(() => new Set(
    shapes.filter(s => hiddenShapeLines.has(s.id)).flatMap(s => s.lineIds)
  ), [shapes, hiddenShapeLines]);

  const studsByLine = useMemo(() => {
    const map = new Map<number, StudLayout[]>();
    for (const layout of studLayouts) {
      for (const lid of [layout.wallLineId, layout.targetLineId]) {
        const arr = map.get(lid) || [];
        if (!arr.some(l => l.id === layout.id)) arr.push(layout);
        map.set(lid, arr);
      }
    }
    return map;
  }, [studLayouts]);

  // ─── per-shape settings ──────────────────────────────────────────────────

  function getShapeIdForLine(lineId: number): number | null {
    return shapes.find(s => s.lineIds.includes(lineId))?.id ?? null;
  }

  // Save current build settings to the active shape when they change
  useEffect(() => {
    if (loadingSettingsRef.current) return;
    if (selectedLineId === null) return;
    const shapeId = getShapeIdForLine(selectedLineId);
    if (shapeId === null) return;
    setShapeSettingsMap(prev => ({
      ...prev,
      [shapeId]: {
        selectedLumberId, customWidthInput, customDepthInput,
        selectedOCId, customOCInput, spacingMode,
      },
    }));
  }, [selectedLumberId, customWidthInput, customDepthInput, selectedOCId, customOCInput, spacingMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load saved settings when switching to a line in a different shape
  useEffect(() => {
    if (selectedLineId === null) return;
    const shapeId = getShapeIdForLine(selectedLineId);
    if (shapeId === null) return;
    const saved = shapeSettingsMap[shapeId];
    if (!saved) return;
    loadingSettingsRef.current = true;
    setSelectedLumberId(saved.selectedLumberId);
    setCustomWidthInput(saved.customWidthInput);
    setCustomDepthInput(saved.customDepthInput);
    setSelectedOCId(saved.selectedOCId);
    setCustomOCInput(saved.customOCInput);
    setSpacingMode(saved.spacingMode);
    requestAnimationFrame(() => { loadingSettingsRef.current = false; });
  }, [selectedLineId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── canvas layout ────────────────────────────────────────────────────────
  const [canvasW, setCanvasW] = useState(SW);
  const [canvasH, setCanvasH] = useState(SH - 230);

  // ─── refs ─────────────────────────────────────────────────────────────────
  const idRef             = useRef(0);
  const studLayoutIdRef   = useRef(0);
  const saveTimer         = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linesRef          = useRef<Seg[]>([]);
  linesRef.current        = lines;
  const studLayoutsRef    = useRef<StudLayout[]>([]);
  studLayoutsRef.current  = studLayouts;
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

  const draggingRef = useRef<{ lineId: number; end: 'start' | 'end' } | null>(null);

  const mmPerUnit  = isImperial ? 304.8 : 10;
  const mmPerPixel = (gridScale * mmPerUnit) / GRID;

  // ─── snap helpers ─────────────────────────────────────────────────────────

  function snapPt(wx: number, wy: number): Pt {
    const threshold = 12;
    for (const s of lines) {
      if (Math.hypot(wx - s.x1, wy - s.y1) < threshold) return { x: s.x1, y: s.y1 };
      if (Math.hypot(wx - s.x2, wy - s.y2) < threshold) return { x: s.x2, y: s.y2 };
    }
    return { x: snap(wx), y: snap(wy) };
  }

  function hitEndpoint(wx: number, wy: number): { lineId: number; end: 'start' | 'end' } | null {
    const threshold = 12;
    for (const s of lines) {
      if (Math.hypot(wx - s.x1, wy - s.y1) < threshold) return { lineId: s.id, end: 'start' };
      if (Math.hypot(wx - s.x2, wy - s.y2) < threshold) return { lineId: s.id, end: 'end' };
    }
    return null;
  }

  // ─── ortho lock ──────────────────────────────────────────────────────────

  function applyOrtho(start: Pt, end: Pt): Pt {
    if (!orthoLock && !shiftHeld.current) return end;
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);
    if (dx >= dy) return { x: end.x, y: start.y };
    return { x: start.x, y: end.y };
  }

  // ─── area calculation ──────────────────────────────────────────────────────

  function findClosedLoops(segs: Seg[]): { vertices: Pt[]; lineIds: number[] }[] {
    const thresh = 2;
    type EPKey = string;
    function epKey(x: number, y: number): EPKey { return `${Math.round(x)},${Math.round(y)}`; }

    const adj = new Map<EPKey, { pt: Pt; neighbors: { pt: Pt; key: EPKey; segId: number }[] }>();
    function getOrCreate(x: number, y: number) {
      const k = epKey(x, y);
      if (!adj.has(k)) adj.set(k, { pt: { x, y }, neighbors: [] });
      return k;
    }
    const allPts: { x: number; y: number; key: EPKey }[] = [];
    for (const s of segs) {
      allPts.push({ x: s.x1, y: s.y1, key: '' });
      allPts.push({ x: s.x2, y: s.y2, key: '' });
    }
    function findKey(x: number, y: number): EPKey {
      for (const p of allPts) {
        if (p.key && Math.hypot(x - p.x, y - p.y) < thresh) return p.key;
      }
      return getOrCreate(x, y);
    }
    for (const p of allPts) p.key = findKey(p.x, p.y);
    // Build edges with segment IDs
    for (const s of segs) {
      const k1 = findKey(s.x1, s.y1), k2 = findKey(s.x2, s.y2);
      if (k1 === k2) continue;
      const n1 = adj.get(k1)!, n2 = adj.get(k2)!;
      if (!n1.neighbors.find(n => n.key === k2)) n1.neighbors.push({ pt: n2.pt, key: k2, segId: s.id });
      if (!n2.neighbors.find(n => n.key === k1)) n2.neighbors.push({ pt: n1.pt, key: k1, segId: s.id });
    }
    // Find simple cycles via DFS
    const loops: { vertices: Pt[]; lineIds: number[] }[] = [];
    const visited = new Set<string>();

    function dfs(startKey: EPKey, currentKey: EPKey, path: EPKey[], edgeIds: number[], depth: number): void {
      if (depth > 8) return;
      const node = adj.get(currentKey);
      if (!node) return;
      for (const nb of node.neighbors) {
        if (nb.key === startKey && path.length >= 3) {
          const loopKey = [...path].sort().join('|');
          if (!visited.has(loopKey)) {
            visited.add(loopKey);
            loops.push({
              vertices: path.map(k => adj.get(k)!.pt),
              lineIds: [...edgeIds, nb.segId],
            });
          }
          continue;
        }
        if (path.includes(nb.key)) continue;
        dfs(startKey, nb.key, [...path, nb.key], [...edgeIds, nb.segId], depth + 1);
      }
    }

    for (const [key] of adj) {
      dfs(key, key, [key], [], 0);
    }
    return loops;
  }

  function shoelaceAreaPx(vertices: Pt[]): number {
    let area = 0;
    const n = vertices.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += vertices[i].x * vertices[j].y;
      area -= vertices[j].x * vertices[i].y;
    }
    return Math.abs(area) / 2;
  }

  // ─── canvas helpers ───────────────────────────────────────────────────────

  function segMmVal(s: Seg) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    return Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
  }

  function mmToDisplayStr(mm: number) {
    return isImperial ? (mm / 304.8).toFixed(1) : (mm / 10).toFixed(1);
  }

  function deleteLine(id: number, skipHistory = false) {
    if (!skipHistory) pushHistory(lines);
    setLines(prev => prev.filter(s => s.id !== id));
    setStudLayouts(prev => prev.filter(l => l.wallLineId !== id && l.targetLineId !== id));
    setLineLengthInputs(prev => { const next = { ...prev }; delete next[id]; return next; });
    setSelectedLineId(prev => prev === id ? null : prev);
    setHoveredId(prev => prev === id ? null : prev);
  }

  function applyLength(id: number, raw: string) {
    const val = parseFloat(raw);
    if (isNaN(val) || val <= 0) return;
    pushHistory(lines);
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

  function pointAlongLine(seg: Seg, distMm: number): Pt {
    const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
    const lenPx = Math.sqrt(dx * dx + dy * dy);
    const distPx = distMm / mmPerPixel;
    const t = Math.max(0, Math.min(1, distPx / lenPx));
    return { x: seg.x1 + dx * t, y: seg.y1 + dy * t };
  }

  // ─── edit actions ─────────────────────────────────────────────────────────

  const activeId = pendingId ?? editingId;

  function openEdit(s: Seg) {
    if (pendingId !== null) return;
    setLengthInput(mmToDisplayStr(segMmVal(s)));
    setEditingId(s.id);
    setTimeout(() => inputRef.current?.focus(), 60);
  }

  function cancelEdit() {
    if (pendingId !== null) setLines(prev => prev.filter(s => s.id !== pendingId));
    setPendingId(null);
    setEditingId(null);
    setLengthInput('');
    setPendingLumberId(null);
  }

  function confirmEdit(id: number) {
    applyLength(id, lengthInput);
    // Apply lumber material when creating a new line
    if (pendingId !== null && pendingLumberId) {
      const preset = lumberPresets.find(p => p.id === pendingLumberId);
      if (preset) {
        setLines(prev => prev.map(l =>
          l.id === id ? { ...l, lumberWidthMm: preset.widthMm, lumberDepthMm: preset.depthMm, lumberLabel: preset.label } : l
        ));
        lastUsedLumberIdRef.current = pendingLumberId;
      }
    }
    setPendingId(null);
    setEditingId(null);
    setLengthInput('');
    setPendingLumberId(null);
  }

  // ─── fit to screen ──────────────────────────────────────────────────────

  function handleFitToScreen() {
    if (lines.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of lines) {
      minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
      minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
    }
    const pad = 80;
    const bboxW = maxX - minX, bboxH = maxY - minY;
    const newZoom = Math.min(
      (canvasW - pad * 2) / Math.max(bboxW, 1),
      (canvasH - pad * 2) / Math.max(bboxH, 1),
      20
    ) * 0.85;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setPan({ x: cx - (canvasW / newZoom) / 2, y: cy - (canvasH / newZoom) / 2 });
    setZoom(newZoom);
    setFitted(true);
  }

  function handleFitShape(shape: Shape) {
    const shapeSegs = shape.lineIds.map(id => lines.find(l => l.id === id)).filter(Boolean) as Seg[];
    if (shapeSegs.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of shapeSegs) {
      minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
      minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
    }
    const pad = 40;
    const bboxW = maxX - minX, bboxH = maxY - minY;
    const newZoom = Math.min(
      (canvasW - pad * 2) / Math.max(bboxW, 1),
      (canvasH - pad * 2) / Math.max(bboxH, 1),
      20
    );
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    setPan({ x: cx - (canvasW / newZoom) / 2, y: cy - (canvasH / newZoom) / 2 });
    setZoom(newZoom);
    setFitted(true);
  }

  function resetView() {
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setFitted(false);
  }

  // ─── tap handler ──────────────────────────────────────────────────────────

  function handleTap(wx: number, wy: number) {
    const m = modeRef.current;

    // While edit panel is open: click on label → switch edit; click elsewhere → close
    if (editingId !== null) {
      const hitSeg = hitLineBody(wx, wy);
      if (hitSeg) openEdit(hitSeg); else cancelEdit();
      return;
    }
    if (pendingId !== null) return;

    if (m === 'draw') {
      if (drawStart !== null) {
        const sp = applyOrtho(drawStart, snapPt(wx, wy));
        const id = idRef.current++;
        const dx = sp.x - drawStart.x, dy = sp.y - drawStart.y;
        const mm = Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
        pushHistory(lines);
        setLines(prev => [...prev, { id, x1: drawStart.x, y1: drawStart.y, x2: sp.x, y2: sp.y, name: lineLetter(letterRef.current++) }]);
        setDrawStart(null); setCursor(null);
        setLengthInput(mmToDisplayStr(mm));
        setPendingId(id);
        setPendingLumberId(lastUsedLumberIdRef.current ?? lumberPresets[0]?.id ?? null);
        setTimeout(() => inputRef.current?.focus(), 60);
        return;
      }
      // Click on a line body → open point picker to start line from a measured point
      const hitSeg = hitLineBody(wx, wy);
      if (hitSeg) {
        const dx = wx - hitSeg.x1, dy = wy - hitSeg.y1;
        const clickDist = Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
        setLinePointPicker({ lineId: hitSeg.id, wx, wy });
        setLinePointInput(mmToDisplayStr(clickDist));
        return;
      }
      const sp = snapPt(wx, wy);
      setSelectedLineId(null);
      setDrawStart({ x: sp.x, y: sp.y });
    }

    if (m === 'build') {
      const hitSeg = hitLineBody(wx, wy);
      if (hitSeg) {
        if (pickingStudTarget) {
          // User is picking the target line for studs
          if (hitSeg.id !== selectedLineId) {
            handlePlaceStuds(hitSeg.id);
            setPickingStudTarget(false);
          }
        } else {
          setSelectedLineId(hitSeg.id);
          setPendingStuds(null);
          setStudMaterialStep(false);
        }
      } else if (pickingStudTarget) {
        // Clicked empty space — cancel picking
        setPickingStudTarget(false);
      }
    }
  }

  // ─── rotate ────────────────────────────────────────────────────────────────

  function handleRotate(degrees: number) {
    if (lines.length === 0) return;
    pushHistory(lines);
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

  // ─── web mouse handlers ───────────────────────────────────────────────────

  function webMouseDown(e: any) {
    // If moving endpoint (click-to-confirm mode), confirm on click
    if (movingEndpoint) {
      setMovingEndpoint(null);
      return;
    }
    // Click-to-confirm for line/shape move/rotate
    if (movingLine) {
      setStudLayouts(prev => prev.filter(l => l.wallLineId !== movingLine.lineId && l.targetLineId !== movingLine.lineId));
      setMovingLine(null); return;
    }
    if (movingShape) {
      const ids = new Set(movingShape.origLines.map(o => o.id));
      setStudLayouts(prev => prev.filter(l => !ids.has(l.wallLineId) && !ids.has(l.targetLineId)));
      setMovingShape(null); return;
    }
    if (rotatingLine) {
      setStudLayouts(prev => prev.filter(l => l.wallLineId !== rotatingLine.lineId && l.targetLineId !== rotatingLine.lineId));
      setRotatingLine(null); return;
    }
    if (rotatingShape) {
      const ids = new Set(rotatingShape.origLines.map(o => o.id));
      setStudLayouts(prev => prev.filter(l => !ids.has(l.wallLineId) && !ids.has(l.targetLineId)));
      setRotatingShape(null); return;
    }

    const rect = e.currentTarget?.getBoundingClientRect?.();

    // Right-click → line/shape context menu
    if (e.button === 2 && rect) {
      const wx = (e.clientX - rect.left) / zoom + pan.x;
      const wy = (e.clientY - rect.top) / zoom + pan.y;
      const hit = hitLineBody(wx, wy);
      if (hit) {
        const shapeId = getShapeIdForLine(hit.id);
        setLineContextMenu({ lineId: hit.id, shapeId, wx, wy });
        setEndpointMenu(null);
        return;
      }
      setLineContextMenu(null);
      return;
    }

    // Close line context menu on left click
    if (lineContextMenu) { setLineContextMenu(null); return; }

    if (rect && modeRef.current !== 'pan' && pendingId === null && editingId === null) {
      const wx = (e.clientX - rect.left) / zoom + pan.x;
      const wy = (e.clientY - rect.top) / zoom + pan.y;
      const ep = hitEndpoint(wx, wy);
      if (ep && drawStart === null && modeRef.current === 'draw') {
        // Show endpoint context menu instead of immediate drag
        setEndpointMenu({ lineId: ep.lineId, end: ep.end, wx, wy });
        return;
      }
    }
    // Close endpoint menu on any other click (don't return — let click register)
    if (endpointMenu) setEndpointMenu(null);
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

    // Moving line (translate both endpoints)
    if (movingLine) {
      const dx = wx - movingLine.anchorX;
      const dy = wy - movingLine.anchorY;
      setLines(prev => prev.map(s => {
        if (s.id !== movingLine.lineId) return s;
        return { ...s,
          x1: snap(movingLine.origX1 + dx), y1: snap(movingLine.origY1 + dy),
          x2: snap(movingLine.origX2 + dx), y2: snap(movingLine.origY2 + dy),
        };
      }));
      return;
    }

    // Moving shape (translate all shape lines)
    if (movingShape) {
      const dx = wx - movingShape.anchorX;
      const dy = wy - movingShape.anchorY;
      const origMap = new Map(movingShape.origLines.map(o => [o.id, o]));
      setLines(prev => prev.map(s => {
        const o = origMap.get(s.id);
        if (!o) return s;
        return { ...s,
          x1: snap(o.x1 + dx), y1: snap(o.y1 + dy),
          x2: snap(o.x2 + dx), y2: snap(o.y2 + dy),
        };
      }));
      return;
    }

    // Rotating line (free rotation around midpoint)
    if (rotatingLine) {
      const angle = Math.atan2(wy - rotatingLine.cy, wx - rotatingLine.cx) - rotatingLine.anchorAngle;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const rot = (ox: number, oy: number) => {
        const rx = ox - rotatingLine.cx, ry = oy - rotatingLine.cy;
        return { x: snap(rotatingLine.cx + rx * cos - ry * sin), y: snap(rotatingLine.cy + rx * sin + ry * cos) };
      };
      const p1 = rot(rotatingLine.origX1, rotatingLine.origY1);
      const p2 = rot(rotatingLine.origX2, rotatingLine.origY2);
      setLines(prev => prev.map(s => s.id !== rotatingLine.lineId ? s : { ...s, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }));
      return;
    }

    // Rotating shape (free rotation around centroid)
    if (rotatingShape) {
      const angle = Math.atan2(wy - rotatingShape.cy, wx - rotatingShape.cx) - rotatingShape.anchorAngle;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const rot = (ox: number, oy: number) => {
        const rx = ox - rotatingShape.cx, ry = oy - rotatingShape.cy;
        return { x: snap(rotatingShape.cx + rx * cos - ry * sin), y: snap(rotatingShape.cy + rx * sin + ry * cos) };
      };
      const origMap = new Map(rotatingShape.origLines.map(o => [o.id, o]));
      setLines(prev => prev.map(s => {
        const o = origMap.get(s.id);
        if (!o) return s;
        const p1 = rot(o.x1, o.y1), p2 = rot(o.x2, o.y2);
        return { ...s, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
      }));
      return;
    }

    // Moving endpoint (click-to-confirm mode)
    if (movingEndpoint) {
      const sp = snapPt(wx, wy);
      const { lineId, end } = movingEndpoint;
      setLines(prev => prev.map(s => {
        if (s.id !== lineId) return s;
        return end === 'start'
          ? { ...s, x1: sp.x, y1: sp.y }
          : { ...s, x2: sp.x, y2: sp.y };
      }));
      return;
    }

    // Dragging an endpoint (legacy hold-drag)
    if (draggingRef.current) {
      const sp = snapPt(wx, wy);
      const { lineId, end } = draggingRef.current;
      setLines(prev => prev.map(s => {
        if (s.id !== lineId) return s;
        return end === 'start'
          ? { ...s, x1: sp.x, y1: sp.y }
          : { ...s, x2: sp.x, y2: sp.y };
      }));
      return;
    }

    if (webDragRef.current) {
      const dx = e.clientX - webDragRef.current.startCX;
      const dy = e.clientY - webDragRef.current.startCY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        webDragRef.current.moved = true;
        if (fitted) setFitted(false);
        setPan({ x: webDragRef.current.startPX - dx / zoom, y: webDragRef.current.startPY - dy / zoom });
        return;
      }
    }

    if (drawStart !== null && modeRef.current === 'draw') {
      const sp = applyOrtho(drawStart, snapPt(wx, wy));
      setCursor(sp);
    }

    const hov = lines.find(s => pointToSegDist(wx, wy, s.x1, s.y1, s.x2, s.y2) < 10);
    setHoveredId(hov?.id ?? null);
  }

  function webMouseUp(e: any) {
    if (draggingRef.current) {
      draggingRef.current = null;
      return;
    }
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
    if (fitted) setFitted(false);
  }

  // ─── ESC key handler (web) ────────────────────────────────────────────────

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (lineContextMenu) { setLineContextMenu(null); return; }
        if (movingLine) { handleUndo(); setMovingLine(null); return; }
        if (movingShape) { handleUndo(); setMovingShape(null); return; }
        if (rotatingLine) { handleUndo(); setRotatingLine(null); return; }
        if (rotatingShape) { handleUndo(); setRotatingShape(null); return; }
        if (studSpacingStep) { setStudSpacingStep(false); return; }
        if (pickingStudTarget) { setPickingStudTarget(false); return; }
        if (endpointMenu) { setEndpointMenu(null); return; }
        if (movingEndpoint) { handleUndo(); setMovingEndpoint(null); return; }
        if (linePointPicker) { setLinePointPicker(null); setLinePointInput(''); return; }
        if (pendingId !== null || editingId !== null) { cancelEdit(); return; }
        if (drawStart !== null) { setDrawStart(null); setCursor(null); return; }
        if (showShapeModal) { setShowShapeModal(false); return; }
      }
      // Undo: Ctrl+Z
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault(); handleUndo(); return;
      }
      // Redo: Ctrl+Shift+Z or Ctrl+Y
      if ((e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) ||
          (e.key === 'y' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault(); handleRedo(); return;
      }
      // Delete/Backspace: delete hovered or selected line (not when typing)
      if ((e.key === 'Delete' || e.key === 'Backspace') &&
          !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault(); handleDeleteLine(); return;
      }
      // Shift key for temporary ortho
      if (e.key === 'Shift') shiftHeld.current = true;
    }
    function handleKeyUp(e: KeyboardEvent) {
      if (e.key === 'Shift') shiftHeld.current = false;
    }
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => { window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp); };
  }, [pendingId, editingId, drawStart, showShapeModal, lines, history, future, hoveredId, selectedLineId, endpointMenu, movingEndpoint, linePointPicker, lineContextMenu, movingLine, movingShape, rotatingLine, rotatingShape, studSpacingStep]);

  // ─── reset with confirmation ────────────────────────────────────────────

  function handleReset() {
    const doReset = () => {
      pushHistory(lines);
      setLines([]); setDrawStart(null); setCursor(null);
      setPan({ x: 0, y: 0 }); setPendingId(null);
      setEditingId(null); setLengthInput(''); setSelectedLineId(null);
      setStudLayouts([]); setLineLengthInputs({}); setStudSpacingStep(false);
      setZoom(1); setFitted(false);
      setEndpointMenu(null); setMovingEndpoint(null);
      setLineContextMenu(null); setMovingLine(null); setMovingShape(null);
      setRotatingLine(null); setRotatingShape(null);
      setLinePointPicker(null); setLinePointInput('');
      letterRef.current = 0;
    };
    if (lines.length === 0) { doReset(); return; }
    if (Platform.OS === 'web') {
      if (window.confirm('Reset sketch? This will clear all lines.')) doReset();
    } else {
      Alert.alert('Reset Sketch', 'This will clear all lines.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: doReset },
      ]);
    }
  }

  // ─── undo / redo actions ──────────────────────────────────────────────────

  function syncLetterRef(segs: Seg[]) {
    // Ensure letterRef is ahead of all existing named lines
    for (const s of segs) {
      if (s.name) {
        const code = s.name.charCodeAt(0) - 64; // A=1, B=2, ...
        if (code >= letterRef.current) letterRef.current = code;
      }
    }
  }

  function handleUndo() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture(f => [...f, { lines, studLayouts }]);
    setLines(prev.lines);
    setStudLayouts(prev.studLayouts);
    syncLetterRef(prev.lines);
    setHistory(h => h.slice(0, -1));
    setPendingId(null); setEditingId(null); setDrawStart(null); setCursor(null);
  }

  function handleRedo() {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    setHistory(h => [...h, { lines, studLayouts }]);
    setLines(next.lines);
    setStudLayouts(next.studLayouts);
    syncLetterRef(next.lines);
    setFuture(f => f.slice(0, -1));
    setPendingId(null); setEditingId(null); setDrawStart(null); setCursor(null);
  }

  // ─── delete / duplicate ────────────────────────────────────────────────────

  function handleDeleteLine() {
    const targetId = hoveredId ?? selectedLineId;
    if (targetId === null) return;
    deleteLine(targetId);
  }

  function handleDuplicate() {
    const targetId = hoveredId ?? selectedLineId;
    if (targetId === null) return;
    const seg = lines.find(s => s.id === targetId);
    if (!seg) return;
    pushHistory(lines);
    const newId = idRef.current++;
    const offset = 20;
    setLines(prev => [...prev, {
      id: newId, x1: seg.x1 + offset, y1: seg.y1 + offset,
      x2: seg.x2 + offset, y2: seg.y2 + offset,
      name: lineLetter(letterRef.current++),
    }]);
  }

  // ─── angle markers ──────────────────────────────────────────────────────────

  function getAngleMarkers(segs: Seg[]) {
    const markers: { cx: number; cy: number; angle: number; a1: number; a2: number; lineId1: number; lineId2: number }[] = [];
    const thresh = 2;
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const s1 = segs[i], s2 = segs[j];
        const combos: [number, number, number, number, number, number, number, number][] = [
          [s1.x1, s1.y1, s1.x2, s1.y2, s2.x1, s2.y1, s2.x2, s2.y2],
          [s1.x1, s1.y1, s1.x2, s1.y2, s2.x2, s2.y2, s2.x1, s2.y1],
          [s1.x2, s1.y2, s1.x1, s1.y1, s2.x1, s2.y1, s2.x2, s2.y2],
          [s1.x2, s1.y2, s1.x1, s1.y1, s2.x2, s2.y2, s2.x1, s2.y1],
        ];
        for (const [px, py, ax, ay, qx, qy, bx, by] of combos) {
          if (Math.hypot(px - qx, py - qy) < thresh) {
            const a1 = Math.atan2(ay - py, ax - px);
            const a2 = Math.atan2(by - qy, bx - qx);
            let diff = Math.abs(a1 - a2);
            if (diff > Math.PI) diff = 2 * Math.PI - diff;
            const deg = Math.round(diff * 180 / Math.PI);
            if (deg > 0 && deg < 360) {
              markers.push({ cx: (px + qx) / 2, cy: (py + qy) / 2, angle: deg, a1, a2, lineId1: s1.id, lineId2: s2.id });
            }
            break;
          }
        }
      }
    }
    return markers;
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
      setFitted(false);
    },
  }), []); // eslint-disable-line

  // ─── shape tool ────────────────────────────────────────────────────────────

  function handleAddShape() {
    const wMm = parseWallMm(shapeWidthInput, isImperial);
    const lMm = shapeType === 'square' ? wMm : parseWallMm(shapeLengthInput, isImperial);
    if (wMm <= 0 || lMm <= 0) return;

    const wPx = wMm / mmPerPixel;
    const lPx = lMm / mmPerPixel;

    let x0: number, y0: number;
    if (lines.length === 0) {
      const cx = pan.x + canvasW / zoom / 2;
      const cy = pan.y + canvasH / zoom / 2;
      x0 = snap(cx - wPx / 2);
      y0 = snap(cy - lPx / 2);
    } else {
      // Place to the right of existing shapes with a 2-grid gap
      let maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const seg of lines) {
        maxX = Math.max(maxX, seg.x1, seg.x2);
        minY = Math.min(minY, seg.y1, seg.y2);
        maxY = Math.max(maxY, seg.y1, seg.y2);
      }
      x0 = snap(maxX + GRID * 4);
      y0 = snap((minY + maxY) / 2 - lPx / 2);
    }
    const x1 = x0 + wPx, y1 = y0 + lPx;

    const newSegs: Seg[] = [
      { id: idRef.current++, x1: x0, y1: y0, x2: x1, y2: y0, name: lineLetter(letterRef.current++) },
      { id: idRef.current++, x1: x1, y1: y0, x2: x1, y2: y1, name: lineLetter(letterRef.current++) },
      { id: idRef.current++, x1: x1, y1: y1, x2: x0, y2: y1, name: lineLetter(letterRef.current++) },
      { id: idRef.current++, x1: x0, y1: y1, x2: x0, y2: y0, name: lineLetter(letterRef.current++) },
    ];

    pushHistory(lines);
    setLines(prev => [...prev, ...newSegs]);
    setShowShapeModal(false);
    setShapeWidthInput('');
    setShapeLengthInput('');
  }

  // ─── stud calc ────────────────────────────────────────────────────────────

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

  const ocSpacingMm = useMemo(() => {
    if (selectedOCId && !customOCInput) {
      const p = ocPresets.find(x => x.id === selectedOCId);
      if (p) return p.spacingMm;
    }
    const v = parseOCMm(customOCInput, isImperial);
    return v > 0 ? v : (ocPresets[0]?.spacingMm ?? 406.4);
  }, [selectedOCId, customOCInput, ocPresets, isImperial]);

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

  function computeStudLengths(
    positions: number[], wallId: number, targetId: number,
    wallBeamWidthMm: number,
    allLines: Seg[], mmPP: number,
  ): number[] {
    const wall = allLines.find(s => s.id === wallId);
    const target = allLines.find(s => s.id === targetId);
    if (!wall) return positions.map(() => 0);
    const angleRad = Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1);
    const cosW = Math.cos(angleRad), sinW = Math.sin(angleRad);
    const wnx = -sinW, wny = cosW;
    const wallMx = (wall.x1 + wall.x2) / 2, wallMy = (wall.y1 + wall.y2) / 2;
    const targetDirSign = target
      ? Math.sign(((target.x1 + target.x2) / 2 - wallMx) * wnx + ((target.y1 + target.y2) / 2 - wallMy) * wny) || 1
      : -1;
    const wallInsetPx = wallBeamWidthMm / mmPP;

    return positions.map(posMm => {
      const posPx = posMm / mmPP;
      const sx = wall.x1 + posPx * cosW;
      const sy = wall.y1 + posPx * sinW;

      let targetT = Infinity;
      if (target) {
        const tdx = target.x2 - target.x1, tdy = target.y2 - target.y1;
        const td = wnx * tdy - wny * tdx;
        if (Math.abs(td) > 0.001) {
          targetT = ((target.x1 - sx) * tdy - (target.y1 - sy) * tdx) / td;
          const tgtU = ((target.x1 - sx) * wny - (target.y1 - sy) * wnx) / td;
          if (tgtU < 0 || tgtU > 1) targetT = Infinity;
        }
      }

      let bestT = targetT;
      let hitLumberWidthMm = target?.lumberWidthMm ?? 0;
      for (const seg of allLines) {
        if (seg.id === wallId || seg.id === targetId) continue;
        const sdx = seg.x2 - seg.x1, sdy = seg.y2 - seg.y1;
        const d = wnx * sdy - wny * sdx;
        if (Math.abs(d) < 0.001) continue;
        const t = ((seg.x1 - sx) * sdy - (seg.y1 - sy) * sdx) / d;
        const u = ((seg.x1 - sx) * wny - (seg.y1 - sy) * wnx) / d;
        if (u < 0 || u > 1) continue;
        const inDir = targetDirSign > 0 ? t > 0.5 : t < -0.5;
        if (inDir && Math.abs(t) < Math.abs(bestT)) {
          bestT = t;
          hitLumberWidthMm = seg.lumberWidthMm ?? 0;
        }
      }

      if (bestT === Infinity) return 0;
      const farInsetPx = hitLumberWidthMm / mmPP;
      const lengthPx = Math.abs(bestT) - wallInsetPx - farInsetPx;
      return Math.max(0, lengthPx * mmPP);
    });
  }

  function computeStudPositions(wallId: number, mode: 'even' | 'standard') {
    const wall = lines.find(l => l.id === wallId);
    if (!wall) return null;
    const wdx = wall.x2 - wall.x1, wdy = wall.y2 - wall.y1;
    const wLenMm = Math.sqrt(wdx * wdx + wdy * wdy) * mmPerPixel;

    const halfStudThick = studThicknessMm / 2;
    const positions: number[] = [];
    let actualOc = ocSpacingMm;

    if (mode === 'standard') {
      for (let i = 1; ; i++) {
        const center = i * ocSpacingMm;
        if (center + halfStudThick > wLenMm) break;
        positions.push(center - halfStudThick);
      }
    } else {
      const nFloat = (wLenMm + studThicknessMm) / ocSpacingMm - 1;
      const nLow = Math.max(1, Math.floor(nFloat));
      const nHigh = Math.ceil(nFloat);
      const ocLow  = (wLenMm + studThicknessMm) / (nLow + 1);
      const ocHigh = nHigh >= 1 ? (wLenMm + studThicknessMm) / (nHigh + 1) : Infinity;
      const n = Math.abs(ocLow - ocSpacingMm) <= Math.abs(ocHigh - ocSpacingMm) ? nLow : nHigh;
      const gap = (wLenMm - n * studThicknessMm) / (n + 1);
      actualOc = gap + studThicknessMm;
      for (let i = 0; i < n; i++) {
        positions.push((i + 1) * gap + i * studThicknessMm);
      }
    }

    if (positions.length === 0) return null;
    return { positions, actualOc };
  }

  function detectCrossings(wallId: number, targetId: number) {
    const wall = lines.find(l => l.id === wallId);
    const tgt = lines.find(l => l.id === targetId);
    let crossingLineCount = 0;
    const crossNames: string[] = [];
    if (wall && tgt) {
      const angleRad = Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1);
      const wnx = Math.sin(angleRad), wny = -Math.cos(angleRad);
      const mx = (wall.x1 + wall.x2) / 2, my = (wall.y1 + wall.y2) / 2;
      const tdx = tgt.x2 - tgt.x1, tdy = tgt.y2 - tgt.y1;
      const td = (-wnx) * tdy - wny * tdx;
      if (Math.abs(td) > 0.001) {
        const tgtT = ((tgt.x1 - mx) * tdy - (tgt.y1 - my) * tdx) / td;
        for (let li = 0; li < lines.length; li++) {
          const seg = lines[li];
          if (seg.id === wallId || seg.id === targetId) continue;
          const sdx = seg.x2 - seg.x1, sdy = seg.y2 - seg.y1;
          const d = (-wnx) * sdy - wny * sdx;
          if (Math.abs(d) < 0.001) continue;
          const t = ((seg.x1 - mx) * sdy - (seg.y1 - my) * sdx) / d;
          const u = ((seg.x1 - mx) * (-wny) - (seg.y1 - my) * (-wnx)) / d;
          if (u < 0 || u > 1) continue;
          if ((tgtT > 0 ? t > 0.5 && t < tgtT : t < -0.5 && t > tgtT)) {
            crossNames.push(seg.name ?? lineLetter(li));
            crossingLineCount++;
          }
        }
        if (crossNames.length > 0) {
          const wallIdx = lines.findIndex(l => l.id === wallId);
          const tgtIdx = lines.findIndex(l => l.id === targetId);
          Alert.alert(
            'Crossing lines detected',
            `Line${crossNames.length > 1 ? 's' : ''} ${crossNames.join(', ')} cross between ${wall?.name ?? lineLetter(wallIdx)} and ${tgt?.name ?? lineLetter(tgtIdx)}. Studs will stop at each crossing.`
          );
        }
      }
    }
    return crossingLineCount;
  }

  function handlePlaceStuds(targetId: number) {
    if (selectedLineId === null || ocSpacingMm <= 0) return;
    const wallId = selectedLineId;
    const result = computeStudPositions(wallId, spacingMode);
    if (!result) return;
    const { positions, actualOc } = result;

    const wall = lines.find(l => l.id === wallId)!;
    const tgt = lines.find(l => l.id === targetId);
    const crossingLineCount = detectCrossings(wallId, targetId);
    const wBeamWidth = wall.lumberWidthMm ?? 0;
    const lengths = computeStudLengths(positions, wallId, targetId, wBeamWidth, lines, mmPerPixel);

    const mat = { widthMm: studMaterialWidthMm || 38.1, depthMm: studMaterialDepthMm || 88.9, label: studMaterialLabel || '—' };
    const isPerStud = studMaterialMode === 'perStud';

    setPendingStuds({
      wallId,
      targetId,
      mode: spacingMode,
      positions,
      lengths,
      actualOcMm: actualOc,
      crossingLineCount,
      allSameMaterial: !isPerStud,
      lumberId: studMaterialId,
      lumberWidthMm: mat.widthMm,
      lumberDepthMm: mat.depthMm,
      lumberLabel: mat.label,
      perStudMaterials: positions.map(() => ({ ...mat })),
      currentStudIndex: 0,
      wallBeamDepthMm: wall.lumberDepthMm ?? 0,
      targetBeamDepthMm: tgt?.lumberDepthMm ?? 0,
      wallBeamWidthMm: wBeamWidth,
      targetBeamWidthMm: tgt?.lumberWidthMm ?? 0,
      wallName: wall.name ?? lineLetter(lines.indexOf(wall)),
      targetName: tgt ? (tgt.name ?? lineLetter(lines.indexOf(tgt))) : '?',
    });
  }

  function advancePendingStud() {
    if (!pendingStuds || pendingStuds.allSameMaterial) return;
    const p = pendingStuds;
    const nextIdx = p.currentStudIndex + 1;
    if (nextIdx >= p.positions.length) {
      // All studs defined — commit
      commitPendingStuds();
    } else {
      setPendingStuds({ ...p, currentStudIndex: nextIdx });
    }
  }

  function commitPendingStuds() {
    if (!pendingStuds) return;
    const p = pendingStuds;
    const isPerStud = !p.allSameMaterial;
    const layout: StudLayout = {
      id: studLayoutIdRef.current++,
      wallLineId: p.wallId,
      targetLineId: p.targetId,
      wallName: p.wallName,
      targetName: p.targetName,
      studPositionsMm: p.positions,
      studLengthsMm: p.lengths,
      studThicknessMm: isPerStud ? (p.perStudMaterials[0]?.widthMm ?? p.lumberWidthMm) : p.lumberWidthMm,
      studDepthMm: isPerStud ? (p.perStudMaterials[0]?.depthMm ?? p.lumberDepthMm) : p.lumberDepthMm,
      ocSpacingMm,
      actualOcMm: p.actualOcMm,
      studCount: p.positions.length + 2 + p.crossingLineCount,
      wallBeamDepthMm: p.wallBeamDepthMm,
      targetBeamDepthMm: p.targetBeamDepthMm,
      wallBeamWidthMm: p.wallBeamWidthMm,
      targetBeamWidthMm: p.targetBeamWidthMm,
      spacingMode: p.mode,
      crossingLineCount: p.crossingLineCount,
      studLumberLabel: isPerStud ? undefined : p.lumberLabel,
      perStudWidthsMm: isPerStud ? p.perStudMaterials.map(m => m.widthMm) : undefined,
      perStudDepthsMm: isPerStud ? p.perStudMaterials.map(m => m.depthMm) : undefined,
      perStudLabels: isPerStud ? p.perStudMaterials.map(m => m.label) : undefined,
    };
    setStudLayouts(prev => [
      ...prev.filter(l => !(l.wallLineId === p.wallId && l.targetLineId === p.targetId)),
      layout,
    ]);
    setPendingStuds(null);
  }

  // placeStuds — used by fillShapeStuds (auto-fill, no confirmation needed)
  function placeStuds(wallId: number, targetId: number, mode: 'even' | 'standard') {
    if (ocSpacingMm <= 0) return;
    const result = computeStudPositions(wallId, mode);
    if (!result) return;
    const { positions, actualOc } = result;

    const wall = lines.find(l => l.id === wallId)!;
    const tgt = lines.find(l => l.id === targetId);
    const crossingLineCount = detectCrossings(wallId, targetId);
    const wBeamWidth = wall.lumberWidthMm ?? 0;
    const lengths = computeStudLengths(positions, wallId, targetId, wBeamWidth, lines, mmPerPixel);

    const layout: StudLayout = {
      id: studLayoutIdRef.current++,
      wallLineId: wallId,
      targetLineId: targetId,
      wallName: wall.name ?? lineLetter(lines.indexOf(wall)),
      targetName: tgt ? (tgt.name ?? lineLetter(lines.indexOf(tgt))) : '?',
      studPositionsMm: positions,
      studLengthsMm: lengths,
      studThicknessMm,
      studDepthMm,
      ocSpacingMm,
      actualOcMm: actualOc,
      studCount: positions.length + 2 + crossingLineCount,
      wallBeamDepthMm: wall.lumberDepthMm ?? 0,
      targetBeamDepthMm: tgt?.lumberDepthMm ?? 0,
      wallBeamWidthMm: wBeamWidth,
      targetBeamWidthMm: tgt?.lumberWidthMm ?? 0,
      spacingMode: mode,
      crossingLineCount,
    };
    setStudLayouts(prev => [
      ...prev.filter(l => !(l.wallLineId === wallId && l.targetLineId === targetId)),
      layout,
    ]);
  }

  function areLinesParallel(a: Seg, b: Seg, toleranceDeg = 15): boolean {
    const angleA = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
    const angleB = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
    let diff = Math.abs(angleA - angleB) % Math.PI;
    if (diff > Math.PI / 2) diff = Math.PI - diff;
    return diff < (toleranceDeg * Math.PI / 180);
  }

  function fillShapeStuds(shapeId: number) {
    const shape = shapes.find(s => s.id === shapeId);
    if (!shape || shape.lineIds.length < 2) return;
    const shapeLines = shape.lineIds.map(id => lines.find(l => l.id === id)).filter(Boolean) as Seg[];
    if (shapeLines.length < 2) return;

    // Find parallel pairs
    const pairs: [Seg, Seg][] = [];
    for (let i = 0; i < shapeLines.length; i++) {
      for (let j = i + 1; j < shapeLines.length; j++) {
        if (areLinesParallel(shapeLines[i], shapeLines[j])) {
          pairs.push([shapeLines[i], shapeLines[j]]);
        }
      }
    }

    // Place studs for each pair (skip if already placed)
    for (const [a, b] of pairs) {
      const existing = studLayouts.find(l =>
        (l.wallLineId === a.id && l.targetLineId === b.id) ||
        (l.wallLineId === b.id && l.targetLineId === a.id)
      );
      if (existing) continue;
      placeStuds(a.id, b.id, spacingMode);
    }
  }

  // ─── recalculate studs when panel values change ──────────────────────────
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (selectedLineId === null || studLayouts.length === 0) return;
    const wallLayouts = studLayouts.filter(l => l.wallLineId === selectedLineId || l.targetLineId === selectedLineId);
    if (wallLayouts.length === 0) return;

    const updated = studLayouts.map(lay => {
      if (lay.wallLineId !== selectedLineId && lay.targetLineId !== selectedLineId) return lay;

      const wall = lines.find(l => l.id === lay.wallLineId);
      if (!wall) return lay;
      const dx = wall.x2 - wall.x1, dy = wall.y2 - wall.y1;
      const wLen = Math.sqrt(dx * dx + dy * dy) * mmPerPixel;

      const halfStudThick = studThicknessMm / 2;
      const positions: number[] = [];
      let actualOc = ocSpacingMm;

      if (spacingMode === 'standard') {
        for (let i = 1; ; i++) {
          const center = i * ocSpacingMm;
          if (center + halfStudThick > wLen) break;
          positions.push(center - halfStudThick);
        }
      } else {
        const nFloat = (wLen + studThicknessMm) / ocSpacingMm - 1;
        const nLow = Math.max(1, Math.floor(nFloat));
        const nHigh = Math.ceil(nFloat);
        const ocLow = (wLen + studThicknessMm) / (nLow + 1);
        const ocHigh = nHigh >= 1 ? (wLen + studThicknessMm) / (nHigh + 1) : Infinity;
        const n = Math.abs(ocLow - ocSpacingMm) <= Math.abs(ocHigh - ocSpacingMm) ? nLow : nHigh;
        const gap = (wLen - n * studThicknessMm) / (n + 1);
        actualOc = gap + studThicknessMm;
        for (let i = 0; i < n; i++) {
          positions.push((i + 1) * gap + i * studThicknessMm);
        }
      }

      if (positions.length === 0) return lay;
      const wBD = wall.lumberDepthMm ?? 0;
      const tgt = lines.find(l => l.id === lay.targetLineId);
      const tBD = tgt?.lumberDepthMm ?? 0;
      const wBW = wall.lumberWidthMm ?? 0;
      const tBW = tgt?.lumberWidthMm ?? 0;
      const lengths = computeStudLengths(
        positions, lay.wallLineId, lay.targetLineId, wBW, lines, mmPerPixel,
      );
      return {
        ...lay,
        studPositionsMm: positions,
        studLengthsMm: lengths,
        studThicknessMm: lay.studLumberLabel ? lay.studThicknessMm : studThicknessMm,
        studDepthMm: lay.studLumberLabel ? lay.studDepthMm : studDepthMm,
        ocSpacingMm,
        actualOcMm: actualOc,
        studCount: positions.length + 2 + (lay.crossingLineCount ?? 0),
        wallBeamDepthMm: wBD,
        targetBeamDepthMm: tBD,
        wallBeamWidthMm: wBW,
        targetBeamWidthMm: tBW,
        wallName: wall.name ?? lineLetter(lines.indexOf(wall)),
        targetName: tgt ? (tgt.name ?? lineLetter(lines.indexOf(tgt))) : lay.targetName,
        spacingMode,
      };
    });

    if (JSON.stringify(updated) !== JSON.stringify(studLayouts)) {
      setStudLayouts(updated);
    }
  }, [ocSpacingMm, studThicknessMm, studDepthMm, spacingMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── recalculate studs when line lumber dimensions change ────────────────
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (studLayouts.length === 0) return;

    const updated = studLayouts.map(lay => {
      const wall = lines.find(l => l.id === lay.wallLineId);
      const tgt  = lines.find(l => l.id === lay.targetLineId);
      const wBD = wall?.lumberDepthMm ?? 0;
      const tBD = tgt?.lumberDepthMm ?? 0;
      const wBW = wall?.lumberWidthMm ?? 0;
      const tBW = tgt?.lumberWidthMm ?? 0;
      const wName = wall ? (wall.name ?? lineLetter(lines.indexOf(wall))) : lay.wallName;
      const tName = tgt ? (tgt.name ?? lineLetter(lines.indexOf(tgt))) : lay.targetName;
      const lengths = computeStudLengths(
        lay.studPositionsMm, lay.wallLineId, lay.targetLineId,
        wBW, lines, mmPerPixel,
      );
      return { ...lay, studLengthsMm: lengths, wallBeamDepthMm: wBD, targetBeamDepthMm: tBD, wallBeamWidthMm: wBW, targetBeamWidthMm: tBW, wallName: wName, targetName: tName };
    });

    if (JSON.stringify(updated) !== JSON.stringify(studLayouts)) {
      setStudLayouts(updated);
    }
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── grid lines ───────────────────────────────────────────────────────────

  const gridLines = useMemo(() => {
    if (!showGrid) return null;
    const vbW = canvasW / zoom, vbH = canvasH / zoom;
    const step = GRID * Math.max(1, Math.ceil(1 / zoom / 2));
    const x0 = Math.floor(pan.x / step) * step;
    const y0 = Math.floor(pan.y / step) * step;
    const x1 = pan.x + vbW + step, y1 = pan.y + vbH + step;
    const els: React.ReactElement[] = [];
    for (let x = x0; x <= x1; x += step)
      els.push(<SvgLine key={`v${x}`} x1={x} y1={y0} x2={x} y2={y1}
        stroke={Colors.border} strokeWidth={0.5} />);
    for (let y = y0; y <= y1; y += step)
      els.push(<SvgLine key={`h${y}`} x1={x0} y1={y} x2={x1} y2={y}
        stroke={Colors.border} strokeWidth={0.5} />);
    return els;
  }, [pan.x, pan.y, showGrid, canvasW, canvasH, zoom]);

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
          const defaultStudThickPx = Math.max(3, layout.studThicknessMm / mmPerPixel);
          const cosW = Math.cos(angleRad), sinW = Math.sin(angleRad);
          const target = lines.find(s => s.id === layout.targetLineId);
          // Wall normal (perpendicular direction)
          const wnx = -sinW, wny = cosW;
          // Determine which side the target is on
          const wallMx = (wall.x1 + wall.x2) / 2, wallMy = (wall.y1 + wall.y2) / 2;
          const targetDirSign = target
            ? Math.sign(((target.x1 + target.x2) / 2 - wallMx) * wnx + ((target.y1 + target.y2) / 2 - wallMy) * wny) || 1
            : -1;

          // Visual inset: half material width (centerline to inner face)
          const wallInsetPx = (layout.wallBeamDepthMm / 2) / mmPerPixel;

          return (
            <G key={layout.id} transform={`translate(${wall.x1}, ${wall.y1}) rotate(${angleDeg})`}>
              {layout.studPositionsMm.map((posMm, idx) => {
                const posPx = posMm / mmPerPixel;
                const sx = wall.x1 + posPx * cosW;
                const sy = wall.y1 + posPx * sinW;
                const studThicknessPx = layout.perStudWidthsMm
                  ? Math.max(3, (layout.perStudWidthsMm[idx] ?? layout.studThicknessMm) / mmPerPixel)
                  : defaultStudThickPx;

                let sH = (layout.perStudDepthsMm ? (layout.perStudDepthsMm[idx] ?? layout.studDepthMm) : layout.studDepthMm) / mmPerPixel;
                let sY = targetDirSign < 0 ? -sH : 0;

                // 1. Compute distance to the TARGET line
                let targetT = Infinity;
                if (target) {
                  const tdx = target.x2 - target.x1, tdy = target.y2 - target.y1;
                  const td = wnx * tdy - wny * tdx;
                  if (Math.abs(td) > 0.001) {
                    targetT = ((target.x1 - sx) * tdy - (target.y1 - sy) * tdx) / td;
                    const tgtU = ((target.x1 - sx) * wny - (target.y1 - sy) * wnx) / td;
                    if (tgtU < 0 || tgtU > 1) targetT = Infinity;
                  }
                }

                // 2. Ray-cast other lines — find nearest hit
                let bestT = targetT;
                let hitWidthMm = target?.lumberDepthMm ?? 0;
                for (const seg of lines) {
                  if (seg.id === wall.id || seg.id === layout.targetLineId) continue;
                  const sdx = seg.x2 - seg.x1, sdy = seg.y2 - seg.y1;
                  const d = wnx * sdy - wny * sdx;
                  if (Math.abs(d) < 0.001) continue;
                  const t = ((seg.x1 - sx) * sdy - (seg.y1 - sy) * sdx) / d;
                  const u = ((seg.x1 - sx) * wny - (seg.y1 - sy) * wnx) / d;
                  if (u < 0 || u > 1) continue;
                  const inDir = targetDirSign > 0 ? t > 0.5 : t < -0.5;
                  if (inDir && Math.abs(t) < Math.abs(bestT)) {
                    bestT = t;
                    hitWidthMm = seg.lumberDepthMm ?? 0;
                  }
                }
                // Flush to inner face: half material width from each centerline
                const farInsetPx = (hitWidthMm / 2) / mmPerPixel;
                if (bestT !== Infinity) {
                  const rawH = Math.abs(bestT);
                  sH = rawH - wallInsetPx - farInsetPx;
                  if (sH < 6) sH = 6;
                  if (targetDirSign < 0) {
                    sY = bestT + farInsetPx;
                  } else {
                    sY = wallInsetPx;
                  }
                }
                if (sH < 6) { sH = 6; sY = sY < 0 ? -6 : 0; }

                return (
                  <Rect
                    key={idx}
                    x={posPx}
                    y={sY}
                    width={studThicknessPx}
                    height={sH}
                    fill={Colors.framing}
                    fillOpacity={0.35}
                    stroke={Colors.framing}
                    strokeWidth={1}
                  />
                );
              })}
            </G>
          );
        })}

        {getAngleMarkers(lines).filter(m =>
          showAngles || angleVisibleLines.has(m.lineId1) || angleVisibleLines.has(m.lineId2)
        ).map((m, idx) => {
          const r = 25;
          // Draw arc from a1 to a2
          let sa = m.a1, ea = m.a2;
          // Ensure we draw the smaller arc
          let sweep = ea - sa;
          if (sweep < -Math.PI) sweep += 2 * Math.PI;
          if (sweep > Math.PI) sweep -= 2 * Math.PI;
          if (sweep < 0) { sa = ea; sweep = -sweep; }
          const x1a = m.cx + r * Math.cos(sa);
          const y1a = m.cy + r * Math.sin(sa);
          const x2a = m.cx + r * Math.cos(sa + sweep);
          const y2a = m.cy + r * Math.sin(sa + sweep);
          const largeArc = sweep > Math.PI ? 1 : 0;
          const midA = sa + sweep / 2;
          const lx = m.cx + (r + 14) * Math.cos(midA);
          const ly = m.cy + (r + 14) * Math.sin(midA);
          return (
            <G key={`angle-${idx}`}>
              <Path
                d={`M ${x1a} ${y1a} A ${r} ${r} 0 ${largeArc} 1 ${x2a} ${y2a}`}
                stroke={Colors.primary} strokeWidth={1.5} fill="none" strokeOpacity={0.7}
              />
              <SvgText
                x={lx} y={ly + 3}
                fill={Colors.primary} fontSize={9} fontWeight="700" textAnchor="middle"
              >
                {m.angle}°
              </SvgText>
            </G>
          );
        })}

        {/* Shape name + area labels on canvas */}
        {shapes.map(shape => {
          const shapeSegs = shape.lineIds.map(id => lines.find(l => l.id === id)).filter(Boolean) as Seg[];
          if (shapeSegs.length === 0) return null;
          const allX = shapeSegs.flatMap(s => [s.x1, s.x2]);
          const allY = shapeSegs.flatMap(s => [s.y1, s.y2]);
          const cx = (Math.min(...allX) + Math.max(...allX)) / 2;
          const cy = (Math.min(...allY) + Math.max(...allY)) / 2;

          const showName = !hiddenShapeNames.has(shape.id);

          // Compute area for this specific shape
          let areaStr = '';
          if (shapeAreaVisible.has(shape.id)) {
            const loops = findClosedLoops(shapeSegs);
            if (loops.length > 0) {
              const verts = loops[0].vertices;
              const areaPx = shoelaceAreaPx(verts);
              const areaMm2 = areaPx * mmPerPixel * mmPerPixel;
              areaStr = isImperial
                ? `${mm2ToFt2(areaMm2).toFixed(1)} ft²`
                : `${mm2ToM2(areaMm2).toFixed(2)} m²`;
            }
          }

          if (!showName && !areaStr) return null;

          const tw = Math.max(50, shape.name.length * 7 + 12);
          const aw = areaStr ? Math.max(50, areaStr.length * 6 + 12) : 0;
          // Layout: name centered, area below with gap
          const nameY = cy - (areaStr ? 12 : 4);
          const areaY = nameY + 20;

          return (
            <G key={`shape-label-${shape.id}`}>
              {showName && (
                <>
                  <Rect x={cx - tw / 2} y={nameY - 8} width={tw} height={16} rx={4}
                    fill="rgba(79,142,247,0.75)" />
                  <SvgText x={cx} y={nameY + 4}
                    fill="#fff" fontSize={9} fontWeight="700" textAnchor="middle"
                  >
                    {shape.name}
                  </SvgText>
                </>
              )}
              {!!areaStr && (
                <>
                  <Rect x={cx - aw / 2} y={(showName ? areaY : cy) - 8} width={aw} height={16} rx={4}
                    fill="rgba(0,0,0,0.6)" />
                  <SvgText x={cx} y={(showName ? areaY : cy) + 4}
                    fill="#fff" fontSize={9} fontWeight="700" textAnchor="middle"
                  >
                    {areaStr}
                  </SvgText>
                </>
              )}
            </G>
          );
        })}

        {(() => {
          return lines.map((s, i) => {
          const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
          const labelW = 24;
          const labelH = 18;
          const isActive   = activeId === s.id;
          const isHov      = hoveredId === s.id;
          const isSelected = selectedLineId === s.id;
          const isPickTarget = pickingStudTarget && !isSelected && selectedLineId !== null;
          const lineColor  = isPickTarget ? Colors.primary : isActive ? Colors.area : isSelected ? Colors.framing : isHov ? Colors.primary : Colors.text;
          const pillFill   = isActive ? Colors.area : isSelected ? Colors.framing : isHov ? Colors.primary : 'rgba(0,0,0,0.72)';

          // Perpendicular offset for label — place outside shapes
          const ldx = s.x2 - s.x1, ldy = s.y2 - s.y1;
          const llen = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
          let nx = -ldy / llen, ny = ldx / llen;

          // If line belongs to any shape, push label away from shape centroid(s)
          const parentShapes = shapes.filter(sh => sh.lineIds.includes(s.id));
          if (parentShapes.length > 0) {
            // Average centroid of all parent shapes
            let acx = 0, acy = 0, totalPts = 0;
            for (const ps of parentShapes) {
              const shapeLines = ps.lineIds.map(id => lines.find(l => l.id === id)).filter(Boolean) as Seg[];
              for (const sl of shapeLines) {
                acx += sl.x1 + sl.x2; acy += sl.y1 + sl.y2; totalPts += 2;
              }
            }
            acx /= totalPts; acy /= totalPts;
            const dot = (acx - mx) * nx + (acy - my) * ny;
            if (dot > 0) { nx = -nx; ny = -ny; }
          }

          const lx = mx + nx * 15, ly = my + ny * 15;

          return (
            <G
              key={s.id}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  const m = modeRef.current;
                  if (m === 'build') {
                    if (pickingStudTarget) {
                      if (s.id !== selectedLineId) {
                        handlePlaceStuds(s.id);
                        setPickingStudTarget(false);
                      }
                    } else {
                      setSelectedLineId(s.id);
                      setPendingStuds(null);
                      setStudMaterialStep(false);
                    }
                  } else if (m === 'draw') {
                    openEdit(s);
                  }
                }
              }}
            >
              {(() => {
                const lineAngleDeg = Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180 / Math.PI;
                const lineLenPx = Math.sqrt((s.x2 - s.x1) ** 2 + (s.y2 - s.y1) ** 2);
                const depthPx = s.lumberDepthMm ? Math.max(3, s.lumberDepthMm / mmPerPixel) : 3;
                return (
                  <G transform={`translate(${s.x1}, ${s.y1}) rotate(${lineAngleDeg})`}>
                    <Rect
                      x={0} y={-depthPx / 2}
                      width={lineLenPx} height={depthPx}
                      fill={lineColor} fillOpacity={0.3}
                      stroke={lineColor} strokeWidth={1}
                    />
                  </G>
                );
              })()}
              <Circle cx={s.x1} cy={s.y1} r={4} fill={lineColor} />
              <Circle cx={s.x2} cy={s.y2} r={4} fill={lineColor} />
              {!hiddenLineIds.has(s.id) && !hiddenLineLetters.has(s.id) && (
                <>
                  <Rect
                    x={lx - labelW / 2} y={ly - labelH / 2}
                    width={labelW} height={labelH} rx={4} fill={pillFill}
                  />
                  <SvgText
                    x={lx} y={ly + 4}
                    fill="#fff" fontSize={10} fontWeight="700" textAnchor="middle"
                  >
                    {s.name ?? lineLetter(i)}
                  </SvgText>
                </>
              )}

            </G>
          );
        });
        })()}
      </Svg>
    );
  }

  // ─── right panel (project only) ────────────────────────────────────────────

  function renderPanel() {
    const lUnit = lumberUnit(isImperial);
    const oUnit = ocUnit(isImperial);
    const wUnitPanel = wallUnit(isImperial);

    return (
      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>

        {/* Shape Tree */}
        <Text style={styles.panelSection}>SHAPES</Text>
        {lines.length === 0 ? (
          <Text style={styles.panelHint}>Draw lines on the canvas</Text>
        ) : (
          <View style={styles.resultsBlock}>
            {(() => {
              const allMarkers = getAngleMarkers(lines);
              const lineNameById = new Map(lines.map((l, i) => [l.id, l.name ?? lineLetter(i)]));

              function renderLineNode(s: Seg, indent: number) {
                const i = lines.indexOf(s);
                const lineAngles = allMarkers.filter(m => m.lineId1 === s.id || m.lineId2 === s.id);
                const angleOn = angleVisibleLines.has(s.id);
                const lineStuds = studsByLine.get(s.id) || [];
                const isCollapsed = !expandedLines.has(s.id);

                return (
                  <View key={s.id} style={{ paddingLeft: indent }}>
                    <View style={[styles.lineRow, selectedLineId === s.id && styles.lineRowSelected]}>
                      {lineStuds.length > 0 && (
                        <Pressable onPress={() => setExpandedLines(prev => {
                          const next = new Set(prev);
                          if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                          return next;
                        })} style={{ paddingRight: 4 }}>
                          <Text style={{ color: Colors.textMuted, fontSize: 10 }}>{isCollapsed ? '▶' : '▼'}</Text>
                        </Pressable>
                      )}
                      <Pressable
                        style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, gap: 6 }}
                        onPress={() => setSelectedLineId(s.id)}
                      >
                        <Text style={styles.lineLetter}>{s.name ?? lineLetter(i)}</Text>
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
                      <Pressable
                        onPress={() => setEditingLumberId(prev => prev === s.id ? null : s.id)}
                        style={[styles.angleToggle, s.lumberLabel ? styles.angleToggleOn : undefined]}
                      >
                        <Text style={[styles.angleToggleTxt, s.lumberLabel ? styles.angleToggleTxtOn : undefined]}>
                          {s.lumberLabel
                            ?? (s.lumberWidthMm != null
                              ? (lumberPresets.find(p => p.widthMm === s.lumberWidthMm && p.depthMm === s.lumberDepthMm)?.label
                                ?? `${Math.round(s.lumberWidthMm)}×${Math.round(s.lumberDepthMm!)}`)
                              : '—')}
                        </Text>
                      </Pressable>
                      {lineAngles.length > 0 && (
                        <Pressable
                          onPress={() => setAngleVisibleLines(prev => {
                            const next = new Set(prev);
                            if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                            return next;
                          })}
                          style={[styles.angleToggle, angleOn && styles.angleToggleOn, { minWidth: 0, paddingHorizontal: 3 }]}
                        >
                          <Text style={[styles.angleToggleTxt, angleOn && styles.angleToggleTxtOn]}>∠</Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => setHiddenLineLetters(prev => {
                          const next = new Set(prev);
                          if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                          return next;
                        })}
                        style={[styles.shapeToggleBtn, !hiddenLineLetters.has(s.id) && styles.shapeToggleBtnOn, { marginLeft: 4 }]}
                      >
                        <Text style={[styles.shapeToggleTxt, !hiddenLineLetters.has(s.id) && styles.shapeToggleTxtOn]}>👁</Text>
                      </Pressable>
                      <Pressable onPress={() => deleteLine(s.id)} style={styles.deleteBtn}>
                        <Text style={styles.deleteBtnText}>×</Text>
                      </Pressable>
                    </View>
                    {editingLumberId === s.id && (
                      <View style={[styles.lineLumberRow, { paddingLeft: indent }]}>
                        {lumberPresets.map(p => (
                          <TouchableOpacity
                            key={p.id}
                            style={[
                              styles.lineLumberBtn,
                              s.lumberWidthMm === p.widthMm && s.lumberDepthMm === p.depthMm && styles.lineLumberBtnOn,
                            ]}
                            onPress={() => {
                              pushHistory(lines);
                              setLines(prev => prev.map(l =>
                                l.id === s.id ? { ...l, lumberWidthMm: p.widthMm, lumberDepthMm: p.depthMm, lumberLabel: p.label } : l
                              ));
                              setEditingLumberId(null);
                            }}
                          >
                            <Text style={[
                              styles.lineLumberTxt,
                              s.lumberWidthMm === p.widthMm && s.lumberDepthMm === p.depthMm && styles.lineLumberTxtOn,
                            ]}>{p.label}</Text>
                          </TouchableOpacity>
                        ))}
                        {s.lumberWidthMm && (
                          <TouchableOpacity
                            onPress={() => {
                              pushHistory(lines);
                              setLines(prev => prev.map(l =>
                                l.id === s.id ? { ...l, lumberWidthMm: undefined, lumberDepthMm: undefined, lumberLabel: undefined } : l
                              ));
                              setEditingLumberId(null);
                            }}
                          >
                            <Text style={{ color: Colors.error, fontSize: 10, fontWeight: '700' }}>✗</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                    {/* Stud leaves under this line */}
                    {!isCollapsed && lineStuds.length > 0 && (
                      <View style={{ paddingLeft: indent + 16 }}>
                        {lineStuds.map(lay => {
                          const wN = (lay.wallName && lay.wallName !== '?') ? lay.wallName : (lineNameById.get(lay.wallLineId) ?? '?');
                          const tN = (lay.targetName && lay.targetName !== '?') ? lay.targetName : (lineNameById.get(lay.targetLineId) ?? '?');
                          const displayLabel = `${wN}→${tN}`;
                          return (
                            <View key={lay.id}>
                              <View style={styles.studLeafHeader}>
                                <Text style={styles.studLeafTxt}>
                                  {displayLabel} ({lay.studCount} studs, {lay.spacingMode === 'even' ? 'Even' : 'Std'})
                                </Text>
                                <TouchableOpacity onPress={() => setStudLayouts(prev => prev.filter(l => l.id !== lay.id))}>
                                  <Text style={styles.clearStudsTxt}>✗</Text>
                                </TouchableOpacity>
                              </View>
                              {lay.studPositionsMm.map((_, si) => (
                                <Text key={si} style={styles.studLeafItem}>
                                  {displayLabel} {si + 1}  {lay.studLengthsMm?.[si] != null ? `${mmToDisplayStr(lay.studLengthsMm[si])} ${wUnitPanel}` : ''}
                                </Text>
                              ))}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              }

              return (
                <>
                  {treeData.shapes.map(shape => {
                    const isShapeCollapsed = !expandedShapes.has(shape.id);
                    const shapeLines = shape.lineIds
                      .map(id => lines.find(l => l.id === id))
                      .filter(Boolean) as Seg[];
                    return (
                      <View key={shape.id}>
                        <View style={styles.shapeHeader}>
                          <Pressable
                            style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                            onPress={() => setExpandedShapes(prev => {
                              const next = new Set(prev);
                              if (next.has(shape.id)) next.delete(shape.id); else next.add(shape.id);
                              return next;
                            })}
                          >
                            <Text style={{ color: Colors.textMuted, fontSize: 10, marginRight: 6 }}>
                              {isShapeCollapsed ? '▶' : '▼'}
                            </Text>
                            {editingShapeName === shape.id ? (
                              <TextInput
                                style={styles.shapeNameInput}
                                value={shape.name}
                                autoFocus
                                onChangeText={v => setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, name: v } : s))}
                                onBlur={() => setEditingShapeName(null)}
                                onSubmitEditing={() => setEditingShapeName(null)}
                                selectTextOnFocus
                                returnKeyType="done"
                              />
                            ) : (
                              <Pressable onPress={() => setEditingShapeName(shape.id)}>
                                <Text style={styles.shapeNameTxt}>{shape.name}</Text>
                              </Pressable>
                            )}
                          </Pressable>
                          <View style={{ flexDirection: 'row', gap: 4 }}>
                            <Pressable
                              style={[styles.shapeToggleBtn, !hiddenShapeNames.has(shape.id) && styles.shapeToggleBtnOn]}
                              onPress={() => setHiddenShapeNames(prev => {
                                const next = new Set(prev);
                                if (next.has(shape.id)) next.delete(shape.id); else next.add(shape.id);
                                return next;
                              })}
                            >
                              <Text style={[styles.shapeToggleTxt, !hiddenShapeNames.has(shape.id) && styles.shapeToggleTxtOn]}>Abc</Text>
                            </Pressable>
                            <Pressable
                              style={[styles.shapeToggleBtn, !hiddenShapeLines.has(shape.id) && styles.shapeToggleBtnOn]}
                              onPress={() => {
                                setHiddenShapeLines(prev => {
                                  const next = new Set(prev);
                                  if (next.has(shape.id)) {
                                    next.delete(shape.id);
                                    // Also clear individual line toggles for this shape
                                    setHiddenLineLetters(prev2 => {
                                      const next2 = new Set(prev2);
                                      for (const lid of shape.lineIds) next2.delete(lid);
                                      return next2;
                                    });
                                  } else {
                                    next.add(shape.id);
                                  }
                                  return next;
                                });
                              }}
                            >
                              <Text style={[styles.shapeToggleTxt, !hiddenShapeLines.has(shape.id) && styles.shapeToggleTxtOn]}>#</Text>
                            </Pressable>
                            <Pressable
                              style={[styles.shapeToggleBtn, shapeAreaVisible.has(shape.id) && styles.shapeToggleBtnOn]}
                              onPress={() => setShapeAreaVisible(prev => {
                                const next = new Set(prev);
                                if (next.has(shape.id)) next.delete(shape.id); else next.add(shape.id);
                                return next;
                              })}
                            >
                              <Text style={[styles.shapeToggleTxt, shapeAreaVisible.has(shape.id) && styles.shapeToggleTxtOn]}>Area</Text>
                            </Pressable>
                            <Pressable
                              style={styles.shapeToggleBtn}
                              onPress={() => handleFitShape(shape)}
                            >
                              <Text style={styles.shapeToggleTxt}>Fit</Text>
                            </Pressable>
                          </View>
                        </View>
                        {!isShapeCollapsed && shapeLines.map(s => renderLineNode(s, 16))}
                      </View>
                    );
                  })}
                  {treeData.ungrouped.length > 0 && (
                    <View>
                      <Text style={styles.ungroupedHeader}>Ungrouped</Text>
                      {treeData.ungrouped.map(s => renderLineNode(s, 16))}
                    </View>
                  )}
                </>
              );
            })()}
          </View>
        )}
        {lines.length > 0 && (
          <TouchableOpacity onPress={() => { pushHistory(lines); setLines([]); setStudLayouts([]); setShapes([]); setSelectedLineId(null); setHoveredId(null); setLineLengthInputs({}); setShapeSettingsMap({}); letterRef.current = 0; }}>
            <Text style={{ color: '#ff4444', fontSize: 12, marginTop: 4 }}>Clear All</Text>
          </TouchableOpacity>
        )}

        {/* Stud Results */}
        <Text style={styles.panelSection}>STUDS</Text>
        {selectedLineId !== null ? (() => {
          const wallLayouts_ = studLayouts.filter(l => l.wallLineId === selectedLineId || l.targetLineId === selectedLineId);
          const totalCrossings = wallLayouts_.reduce((sum, l) => sum + (l.crossingLineCount ?? 0), 0);
          const displayCount = studResult.studCount + totalCrossings;
          const displayBays = studResult.bays + totalCrossings;
          return (
          <View style={styles.resultsBlock}>
            <View style={[styles.resultRow, styles.rowBorder]}>
              <Text style={styles.resultKey}>Count</Text>
              <Text style={[styles.resultVal, styles.resultAccent]}>{displayCount}</Text>
            </View>
            <View style={[styles.resultRow, styles.rowBorder]}>
              <Text style={styles.resultKey}>Bays</Text>
              <Text style={styles.resultVal}>{displayBays}</Text>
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
          ); })() : (
          <Text style={styles.panelHint}>Switch to 🔨 mode and tap a line</Text>
        )}

        {/* Material step — shown after clicking "Place on Line", before picking target */}
        {studMaterialStep && !pickingStudTarget && !pendingStuds && (
          <View>
            <Text style={styles.panelSection}>STUD MATERIAL</Text>
            <View style={styles.presetRow}>
              {lumberPresets.map(pr => {
                const on = studMaterialId === pr.id;
                return (
                  <TouchableOpacity
                    key={pr.id}
                    style={[styles.presetBtn, on && styles.presetBtnOn]}
                    onPress={() => {
                      setStudMaterialId(pr.id);
                      setStudMaterialLabel(pr.label);
                      setStudMaterialWidthMm(pr.widthMm);
                      setStudMaterialDepthMm(pr.depthMm);
                    }}
                  >
                    <Text style={[styles.presetTxt, on && styles.presetTxtOn]}>{pr.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={[styles.presetRow, { marginTop: 6 }]}>
              <TouchableOpacity
                style={[styles.presetBtn, studMaterialMode === 'all' && styles.presetBtnOn]}
                onPress={() => setStudMaterialMode('all')}
              >
                <Text style={[styles.presetTxt, studMaterialMode === 'all' && styles.presetTxtOn]}>All Same</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.presetBtn, studMaterialMode === 'perStud' && styles.presetBtnOn]}
                onPress={() => setStudMaterialMode('perStud')}
              >
                <Text style={[styles.presetTxt, studMaterialMode === 'perStud' && styles.presetTxtOn]}>Per Stud</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 8, gap: 8 }}>
              <TouchableOpacity
                style={[styles.placeStudsBtn, { flex: 1, backgroundColor: Colors.primary }]}
                onPress={() => {
                  setStudMaterialStep(false);
                  setStudSpacingStep(true);
                }}
              >
                <Text style={[styles.placeStudsTxt, { color: '#fff' }]}>OK</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.placeStudsBtn, { flex: 1 }]}
                onPress={() => setStudMaterialStep(false)}
              >
                <Text style={styles.placeStudsTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Spacing step — shown after material, before picking target */}
        {studSpacingStep && !pickingStudTarget && !pendingStuds && (
          <View>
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
            <Text style={[styles.panelSection, { marginTop: 8 }]}>SPACING MODE</Text>
            <View style={styles.presetRow}>
              <TouchableOpacity
                style={[styles.presetBtn, spacingMode === 'even' && styles.presetBtnOn]}
                onPress={() => setSpacingMode('even')}
              >
                <Text style={[styles.presetTxt, spacingMode === 'even' && styles.presetTxtOn]}>Even</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.presetBtn, spacingMode === 'standard' && styles.presetBtnOn]}
                onPress={() => setSpacingMode('standard')}
              >
                <Text style={[styles.presetTxt, spacingMode === 'standard' && styles.presetTxtOn]}>Standard OC</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 8, gap: 8 }}>
              <TouchableOpacity
                style={[styles.placeStudsBtn, { flex: 1, backgroundColor: Colors.primary }]}
                onPress={() => {
                  setStudSpacingStep(false);
                  setPickingStudTarget(true);
                }}
              >
                <Text style={[styles.placeStudsTxt, { color: '#fff' }]}>OK</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.placeStudsBtn, { flex: 1 }]}
                onPress={() => setStudSpacingStep(false)}
              >
                <Text style={styles.placeStudsTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Pending stud confirmation — after target tap */}
        {pendingStuds && (() => {
          const p = pendingStuds;
          const tName = (p.targetName && p.targetName !== '?') ? p.targetName : '?';

          // All Same mode — simple confirm
          if (p.allSameMaterial) {
            return (
              <View>
                <Text style={styles.panelSection}>{p.positions.length} STUDS → {tName} ({p.lumberLabel})</Text>
                <View style={{ flexDirection: 'row', marginTop: 8, gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.placeStudsBtn, { flex: 1, backgroundColor: Colors.primary }]}
                    onPress={commitPendingStuds}
                  >
                    <Text style={[styles.placeStudsTxt, { color: '#fff' }]}>✓</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.placeStudsBtn, { flex: 1 }]}
                    onPress={() => setPendingStuds(null)}
                  >
                    <Text style={styles.placeStudsTxt}>✗</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }

          // Per Stud mode — step through each stud
          const idx = p.currentStudIndex;
          const total = p.positions.length;
          const currentMat = p.perStudMaterials[idx];
          const isLast = idx >= total - 1;
          return (
            <View>
              <Text style={styles.panelSection}>STUD #{idx + 1} OF {total} → {tName}</Text>
              <View style={styles.presetRow}>
                {lumberPresets.map(pr => {
                  const on = currentMat && currentMat.widthMm === pr.widthMm && currentMat.depthMm === pr.depthMm;
                  return (
                    <TouchableOpacity
                      key={pr.id}
                      style={[styles.presetBtn, on && styles.presetBtnOn]}
                      onPress={() => {
                        setPendingStuds(prev => {
                          if (!prev) return null;
                          const updated = [...prev.perStudMaterials];
                          updated[idx] = { widthMm: pr.widthMm, depthMm: pr.depthMm, label: pr.label };
                          return { ...prev, perStudMaterials: updated };
                        });
                      }}
                    >
                      <Text style={[styles.presetTxt, on && styles.presetTxtOn]}>{pr.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', marginTop: 8, gap: 8 }}>
                <TouchableOpacity
                  style={[styles.placeStudsBtn, { flex: 1, backgroundColor: Colors.primary }]}
                  onPress={isLast ? commitPendingStuds : advancePendingStud}
                >
                  <Text style={[styles.placeStudsTxt, { color: '#fff' }]}>{isLast ? '✓' : '→'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.placeStudsBtn, { flex: 1 }]}
                  onPress={() => setPendingStuds(null)}
                >
                  <Text style={styles.placeStudsTxt}>✗</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })()}

        {/* Place Studs button + target picking + existing layouts */}
        {!pendingStuds && !studMaterialStep && !studSpacingStep && (() => {
          const wallLayouts = studLayouts.filter(l => l.wallLineId === selectedLineId || l.targetLineId === selectedLineId);
          const canPlace = wallLengthMm > 0 && studResult.studCount > 0;
          const lineSelected = selectedLineId !== null;
          return (
            <>
              {(canPlace || !lineSelected) && (
                <TouchableOpacity
                  style={[styles.placeStudsBtn, (!lineSelected || pickingStudTarget) && styles.placeStudsBtnDim]}
                  onPress={lineSelected && !pickingStudTarget
                    ? () => setStudMaterialStep(true)
                    : pickingStudTarget
                      ? () => setPickingStudTarget(false)
                      : undefined}
                  activeOpacity={lineSelected ? 0.7 : 1}
                >
                  <Text style={[styles.placeStudsTxt, !lineSelected && styles.placeStudsTxtDim]}>
                    {pickingStudTarget ? 'Cancel' : 'Add Studs'}
                  </Text>
                </TouchableOpacity>
              )}
              {pickingStudTarget && (
                <Text style={styles.panelHint}>Tap the target line studs should extend to</Text>
              )}
              {canPlace && !lineSelected && !pickingStudTarget && (
                <Text style={styles.panelHint}>Switch to 🔨 mode and tap a line first</Text>
              )}
              {wallLayouts.length > 0 && !pickingStudTarget && (
                <>
                  <Text style={styles.panelSection}>SPACING MODE</Text>
                  <View style={styles.presetRow}>
                    <TouchableOpacity
                      style={[styles.presetBtn, spacingMode === 'even' && styles.presetBtnOn]}
                      onPress={() => setSpacingMode('even')}
                    >
                      <Text style={[styles.presetTxt, spacingMode === 'even' && styles.presetTxtOn]}>Even</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.presetBtn, spacingMode === 'standard' && styles.presetBtnOn]}
                      onPress={() => setSpacingMode('standard')}
                    >
                      <Text style={[styles.presetTxt, spacingMode === 'standard' && styles.presetTxtOn]}>Standard OC</Text>
                    </TouchableOpacity>
                  </View>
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
                  {wallLayouts.map(lay => {
                    const matLabel = lay.studLumberLabel ?? (lay.perStudLabels ? 'mixed' : `${fmtLumberDim(lay.studThicknessMm, isImperial)}×${fmtLumberDim(lay.studDepthMm, isImperial)}`);
                    return (
                      <View key={lay.id} style={styles.studConfirmRow}>
                        <Text style={styles.studConfirmTxt}>
                          ✓ {lay.studCount} studs → {(lay.targetName && lay.targetName !== '?') ? lay.targetName : lineLetter(lines.findIndex(l => l.id === lay.targetLineId))} ({matLabel}, {lay.spacingMode === 'even' ? 'Even' : 'Std'}{lay.spacingMode === 'even' && lay.actualOcMm !== lay.ocSpacingMm ? ` ${isImperial ? `${(lay.actualOcMm / 25.4).toFixed(1)}"` : `${Math.round(lay.actualOcMm)}mm`}` : ''})
                        </Text>
                        <TouchableOpacity
                          onPress={() => setStudLayouts(prev => prev.filter(l => l.id !== lay.id))}
                        >
                          <Text style={styles.clearStudsTxt}>✗</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                  {wallLayouts.length > 1 && (
                    <TouchableOpacity
                      onPress={() => setStudLayouts(prev => prev.filter(l => l.wallLineId !== selectedLineId))}
                    >
                      <Text style={styles.clearStudsTxt}>✗ Clear All Studs</Text>
                    </TouchableOpacity>
                  )}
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
  const webCursor = (movingLine || movingShape) ? 'grab'
    : (rotatingLine || rotatingShape) ? 'crosshair'
    : movingEndpoint ? 'crosshair'
    : mode === 'draw' ? (drawStart ? 'crosshair' : 'default') : mode === 'build' ? 'pointer' : 'grab';

  return (
    <View style={styles.container}>
      <HeaderBar title={displayTitle} showBack={showBack} />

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

        <Tip label="Toggle grid">
          <TouchableOpacity
            style={[styles.toolBtn, showGrid && styles.toolBtnOn]}
            onPress={() => setShowGrid(v => !v)}
          >
            <Text style={[styles.toolBtnTxt, showGrid && styles.toolBtnTxtOn]}>#</Text>
          </TouchableOpacity>
        </Tip>

        <View style={styles.modeWrap}>
          <Tip label="Draw lines">
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'draw' && styles.modeBtnOn]}
              onPress={() => { setMode('draw'); setDrawStart(null); setCursor(null); setMovingEndpoint(null); setEndpointMenu(null); setLinePointPicker(null); setPickingStudTarget(false); setStudMaterialStep(false); }}
            >
              <Text style={styles.modeTxt}>✏</Text>
            </TouchableOpacity>
          </Tip>
          <Tip label="Build mode — place studs">
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'build' && styles.modeBtnOn]}
              onPress={() => { setMode('build'); setDrawStart(null); setCursor(null); setShowPanel(true); setEndpointMenu(null); setLinePointPicker(null); setMovingEndpoint(null); setPickingStudTarget(false); setStudMaterialStep(false); }}
            >
              <Text style={styles.modeTxt}>🔨</Text>
            </TouchableOpacity>
          </Tip>
          {Platform.OS !== 'web' && (
            <Tip label="Pan canvas">
              <TouchableOpacity
                style={[styles.modeBtn, mode === 'pan' && styles.modeBtnOn]}
                onPress={() => { setMode('pan'); setDrawStart(null); setCursor(null); setEndpointMenu(null); setLinePointPicker(null); setMovingEndpoint(null); setPickingStudTarget(false); setStudMaterialStep(false); }}
              >
                <Text style={styles.modeTxt}>✋</Text>
              </TouchableOpacity>
            </Tip>
          )}
        </View>

        <Tip label="Ortho lock (right angles only)">
          <TouchableOpacity
            style={[styles.toolBtn, orthoLock && styles.toolBtnOn]}
            onPress={() => setOrthoLock(v => !v)}
          >
            <Text style={[styles.toolBtnTxt, orthoLock && styles.toolBtnTxtOn]}>⊥</Text>
          </TouchableOpacity>
        </Tip>

        <View style={styles.modeWrap}>
          <Tip label="Undo">
            <TouchableOpacity
              style={[styles.modeBtn, history.length === 0 && { opacity: 0.4 }]}
              onPress={handleUndo}
              disabled={history.length === 0}
            >
              <Text style={styles.modeTxt}>↩</Text>
            </TouchableOpacity>
          </Tip>
          <Tip label="Redo">
            <TouchableOpacity
              style={[styles.modeBtn, future.length === 0 && { opacity: 0.4 }]}
              onPress={handleRedo}
              disabled={future.length === 0}
            >
              <Text style={styles.modeTxt}>↪</Text>
            </TouchableOpacity>
          </Tip>
        </View>

        <Tip label="Delete line">
          <TouchableOpacity
            style={[styles.toolBtn, (hoveredId ?? selectedLineId) === null && { opacity: 0.4 }]}
            onPress={handleDeleteLine}
            disabled={(hoveredId ?? selectedLineId) === null}
          >
            <Text style={styles.toolBtnTxt}>🗑</Text>
          </TouchableOpacity>
        </Tip>

        <Tip label="Duplicate line">
          <TouchableOpacity
            style={[styles.toolBtn, (hoveredId ?? selectedLineId) === null && { opacity: 0.4 }]}
            onPress={handleDuplicate}
            disabled={(hoveredId ?? selectedLineId) === null}
          >
            <Text style={styles.toolBtnTxt}>⧉</Text>
          </TouchableOpacity>
        </Tip>

        <Tip label="Show angles">
          <TouchableOpacity
            style={[styles.toolBtn, showAngles && styles.toolBtnOn]}
            onPress={() => {
              setShowAngles(v => {
                if (!v) {
                  setAngleVisibleLines(new Set());
                }
                return !v;
              });
            }}
          >
            <Text style={[styles.toolBtnTxt, showAngles && styles.toolBtnTxtOn]}>∠</Text>
          </TouchableOpacity>
        </Tip>

        <View style={styles.zoomWrap}>
          <Tip label="Zoom in">
            <TouchableOpacity style={styles.zoomBtn}
              onPress={() => setZoom(z => Math.min(20, z * 1.25))}>
              <Text style={styles.zoomTxt}>+</Text>
            </TouchableOpacity>
          </Tip>
          <Text style={styles.zoomLbl}>{Math.round(zoom * 100)}%</Text>
          <Tip label="Zoom out">
            <TouchableOpacity style={styles.zoomBtn}
              onPress={() => setZoom(z => Math.max(0.1, z / 1.25))}>
              <Text style={styles.zoomTxt}>−</Text>
            </TouchableOpacity>
          </Tip>
        </View>

        <Tip label="Add a rectangle or square">
          <TouchableOpacity
            style={[styles.toolBtn, showShapeModal && styles.toolBtnOn]}
            onPress={() => setShowShapeModal(v => !v)}
          >
            <Text style={[styles.toolBtnTxt, showShapeModal && styles.toolBtnTxtOn]}>□ Add Shape</Text>
          </TouchableOpacity>
        </Tip>

        {projectId && (
          <Tip label="Toggle build panel">
            <TouchableOpacity
              style={[styles.toolBtn, showPanel && styles.toolBtnOn]}
              onPress={() => setShowPanel(v => !v)}
            >
              <Text style={[styles.toolBtnTxt, showPanel && styles.toolBtnTxtOn]}>≡ Panel</Text>
            </TouchableOpacity>
          </Tip>
        )}

        {/* Fit to screen toggle */}
        <Tip label="Fit drawing to screen">
          <TouchableOpacity
            style={[styles.toolBtn, fitted && styles.toolBtnOn]}
            onPress={handleFitToScreen}
            disabled={lines.length === 0}
          >
            <Text style={[
              styles.toolBtnTxt,
              fitted && styles.toolBtnTxtOn,
              lines.length === 0 && { opacity: 0.4 },
            ]}>⊞ Fit</Text>
          </TouchableOpacity>
        </Tip>

        <Tip label="Clear all lines">
          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleReset}
          >
            <Text style={styles.resetTxt}>Reset</Text>
          </TouchableOpacity>
        </Tip>
      </View>

      {/* Main row */}
      <View style={styles.mainRow}>
        {/* Canvas */}
        <View
          style={[styles.canvasContainer, projectId && showPanel && styles.canvasWithPanel]}
          onLayout={e => {
            setCanvasW(e.nativeEvent.layout.width);
            setCanvasH(e.nativeEvent.layout.height);
          }}
        >
          {/* Length edit overlay */}
          {activeId !== null && (
            <View style={styles.editOverlay}>
              <Text style={styles.editLbl}>
                {pendingId !== null ? '✎  Set line length' : '✎  Edit length'}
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
              {pendingId !== null && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  <Text style={{ color: Colors.textMuted, fontSize: 11, width: '100%', marginBottom: 2 }}>Material:</Text>
                  {lumberPresets.map(p => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.presetBtn, pendingLumberId === p.id && styles.presetBtnOn]}
                      onPress={() => setPendingLumberId(p.id)}
                    >
                      <Text style={[styles.presetTxt, pendingLumberId === p.id && styles.presetTxtOn]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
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

          {/* Picking target line banner */}
          {pickingStudTarget && (
            <View style={styles.pickingBanner}>
              <Text style={styles.pickingBannerTxt}>Tap the line studs should extend to</Text>
              <TouchableOpacity onPress={() => setPickingStudTarget(false)}>
                <Text style={styles.pickingBannerCancel}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Endpoint context menu */}
          {endpointMenu && (() => {
            const seg = lines.find(s => s.id === endpointMenu.lineId);
            if (!seg) return null;
            const epx = endpointMenu.end === 'start' ? seg.x1 : seg.x2;
            const epy = endpointMenu.end === 'start' ? seg.y1 : seg.y2;
            const sx = (epx - pan.x) * zoom;
            const sy = (epy - pan.y) * zoom;
            return (
              <View style={{
                position: 'absolute', left: sx + 8, top: sy - 20, zIndex: 30,
                backgroundColor: Colors.surfaceElevated,
                borderRadius: 8, padding: 4, gap: 2,
                borderWidth: 1, borderColor: Colors.border,
                shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, elevation: 8,
              }}>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                  onPress={() => {
                    setDrawStart({ x: epx, y: epy });
                    setEndpointMenu(null);
                  }}
                >
                  <Text style={{ color: Colors.text, fontSize: 13, fontWeight: '600' }}>+ Add line</Text>
                </TouchableOpacity>
                <View style={{ height: 1, backgroundColor: Colors.border }} />
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                  onPress={() => {
                    pushHistory(lines);
                    setMovingEndpoint({ lineId: endpointMenu.lineId, end: endpointMenu.end });
                    setEndpointMenu(null);
                  }}
                >
                  <Text style={{ color: Colors.text, fontSize: 13, fontWeight: '600' }}>↔ Move point</Text>
                </TouchableOpacity>
              </View>
            );
          })()}

          {/* Line/shape context menu */}
          {lineContextMenu && (() => {
            const sx = (lineContextMenu.wx - pan.x) * zoom;
            const sy = (lineContextMenu.wy - pan.y) * zoom;
            const hasShape = lineContextMenu.shapeId !== null;
            const menuItemStyle = { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 };
            const menuTxtStyle = { color: Colors.text, fontSize: 13, fontWeight: '600' as const };
            const sep = <View style={{ height: 1, backgroundColor: Colors.border }} />;
            return (
              <View style={{
                position: 'absolute', left: sx + 8, top: sy - 20, zIndex: 30,
                backgroundColor: Colors.surfaceElevated,
                borderRadius: 8, padding: 4, gap: 2,
                borderWidth: 1, borderColor: Colors.border,
                shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, elevation: 8,
              }}>
                <TouchableOpacity style={menuItemStyle} onPress={() => {
                  const seg = lines.find(s => s.id === lineContextMenu.lineId);
                  if (!seg) return;
                  pushHistory(lines);
                  setMovingLine({
                    lineId: seg.id, anchorX: lineContextMenu.wx, anchorY: lineContextMenu.wy,
                    origX1: seg.x1, origY1: seg.y1, origX2: seg.x2, origY2: seg.y2,
                  });
                  setLineContextMenu(null);
                }}>
                  <Text style={menuTxtStyle}>↔ Move Line</Text>
                </TouchableOpacity>
                {sep}
                <TouchableOpacity style={menuItemStyle} onPress={() => {
                  const seg = lines.find(s => s.id === lineContextMenu.lineId);
                  if (!seg) return;
                  pushHistory(lines);
                  const cx = (seg.x1 + seg.x2) / 2, cy = (seg.y1 + seg.y2) / 2;
                  const anchorAngle = Math.atan2(lineContextMenu.wy - cy, lineContextMenu.wx - cx);
                  setRotatingLine({
                    lineId: seg.id, cx, cy,
                    origX1: seg.x1, origY1: seg.y1, origX2: seg.x2, origY2: seg.y2,
                    anchorAngle,
                  });
                  setLineContextMenu(null);
                }}>
                  <Text style={menuTxtStyle}>↻ Rotate Line</Text>
                </TouchableOpacity>
                {hasShape && (<>
                  {sep}
                  <TouchableOpacity style={menuItemStyle} onPress={() => {
                    const shape = shapes.find(s => s.id === lineContextMenu.shapeId);
                    if (!shape) return;
                    pushHistory(lines);
                    const origLines = lines.filter(s => shape.lineIds.includes(s.id))
                      .map(s => ({ id: s.id, x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }));
                    setMovingShape({
                      shapeId: shape.id, anchorX: lineContextMenu.wx, anchorY: lineContextMenu.wy,
                      origLines,
                    });
                    setLineContextMenu(null);
                  }}>
                    <Text style={menuTxtStyle}>↔ Move Shape</Text>
                  </TouchableOpacity>
                  {sep}
                  <TouchableOpacity style={menuItemStyle} onPress={() => {
                    const shape = shapes.find(s => s.id === lineContextMenu.shapeId);
                    if (!shape) return;
                    pushHistory(lines);
                    const shapeLines = lines.filter(s => shape.lineIds.includes(s.id));
                    const origLines = shapeLines.map(s => ({ id: s.id, x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }));
                    let cx = 0, cy = 0, n = 0;
                    for (const s of shapeLines) { cx += s.x1 + s.x2; cy += s.y1 + s.y2; n += 2; }
                    cx /= n; cy /= n;
                    const anchorAngle = Math.atan2(lineContextMenu.wy - cy, lineContextMenu.wx - cx);
                    setRotatingShape({ shapeId: shape.id, cx, cy, origLines, anchorAngle });
                    setLineContextMenu(null);
                  }}>
                    <Text style={menuTxtStyle}>↻ Rotate Shape</Text>
                  </TouchableOpacity>
                </>)}
              </View>
            );
          })()}

          {/* Line point picker overlay */}
          {linePointPicker && (() => {
            const seg = lines.find(s => s.id === linePointPicker.lineId);
            if (!seg) return null;
            const totalMm = segMmVal(seg);
            return (
              <View style={styles.editOverlay}>
                <Text style={styles.editLbl}>
                  Start line from point on {seg.name ?? '?'} ({mmToDisplayStr(totalMm)} {wUnit} total)
                </Text>
                <View style={styles.editRow}>
                  <Text style={{ color: Colors.textSecondary, fontSize: 12 }}>Distance:</Text>
                  <TextInput
                    style={[styles.editInput, { flex: 1 }]}
                    value={linePointInput}
                    onChangeText={setLinePointInput}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    autoFocus
                    returnKeyType="done"
                    blurOnSubmit={false}
                    onSubmitEditing={() => {
                      const distMm = parseFloat(linePointInput) * mmPerUnit;
                      if (isNaN(distMm) || distMm < 0) return;
                      const pt = pointAlongLine(seg, distMm);
                      setDrawStart(pt);
                      setLinePointPicker(null);
                      setLinePointInput('');
                    }}
                  />
                  <Text style={styles.editUnit}>{wUnit}</Text>
                  <TouchableOpacity style={styles.confirmBtn} onPress={() => {
                    const distMm = parseFloat(linePointInput) * mmPerUnit;
                    if (isNaN(distMm) || distMm < 0) return;
                    const pt = pointAlongLine(seg, distMm);
                    setDrawStart(pt);
                    setLinePointPicker(null);
                    setLinePointInput('');
                  }}>
                    <Text style={styles.confirmTxt}>✓</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => {
                    setLinePointPicker(null);
                    setLinePointInput('');
                  }}>
                    <Text style={styles.cancelTxt}>✗</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })()}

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
              onContextMenu={(e: any) => e.preventDefault()}
              onMouseLeave={() => { webDragRef.current = null; setHoveredId(null); }}
            >
              {renderScene(canvasW, canvasH)}
            </div>
          ) : (
            <View style={{ flex: 1 }} {...panResponder.panHandlers}>
              {(mode === 'draw' || mode === 'build') ? (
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

        {projectId && showPanel && renderPanel()}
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
    borderWidth: 1, borderColor: Colors.success,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  studConfirmTxt:  { color: Colors.success, fontSize: 12, fontWeight: '700' },
  clearStudsTxt: {
    color: Colors.error, fontSize: 11, marginTop: 6,
    fontWeight: '700', textAlign: 'center',
  },
  pickingBanner: {
    position: 'absolute', top: 12, left: '10%', right: '10%', zIndex: 25,
    backgroundColor: Colors.framing, borderRadius: 10, padding: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, elevation: 8,
  },
  pickingBannerTxt: {
    color: '#fff', fontSize: 14, fontWeight: '700',
  },
  pickingBannerCancel: {
    color: '#fff', fontSize: 13, fontWeight: '600', textDecorationLine: 'underline',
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
  angleToggle: {
    paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4,
    backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, marginLeft: 4,
  },
  angleToggleOn: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}20` },
  angleToggleTxt: { color: Colors.textMuted, fontSize: 9, fontWeight: '600' },
  angleToggleTxtOn: { color: Colors.primary },
  lineLumberRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingLeft: 22,
    paddingVertical: 4, alignItems: 'center',
  },
  lineLumberBtn: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border,
  },
  lineLumberBtnOn: { borderColor: Colors.framing, backgroundColor: `${Colors.framing}20` },
  lineLumberTxt: { color: Colors.textMuted, fontSize: 10, fontWeight: '600' },
  lineLumberTxtOn: { color: Colors.framing },
  shapeDiagram:   {
    alignItems: 'center', marginBottom: 10, backgroundColor: Colors.background,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.border, padding: 4,
  },
  shapeHeader: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 4,
    backgroundColor: `${Colors.primary}15`, borderRadius: 6, marginTop: 6,
  },
  shapeNameTxt: { color: Colors.primary, fontSize: 13, fontWeight: '700' },
  shapeNameInput: {
    color: Colors.primary, fontSize: 13, fontWeight: '700',
    backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.primary,
    borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, minWidth: 80,
  },
  ungroupedHeader: {
    color: Colors.textMuted, fontSize: 12, fontWeight: '700',
    paddingVertical: 6, paddingHorizontal: 4, marginTop: 6,
  },
  studLeafHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 2,
  },
  studLeafTxt: { color: Colors.framing, fontSize: 11, fontWeight: '700' },
  studLeafItem: { color: Colors.textMuted, fontSize: 10, paddingLeft: 8, paddingVertical: 1 },
  shapeToggleBtn: {
    paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4,
    borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.background,
  },
  shapeToggleBtnOn: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}20` },
  shapeToggleTxt: { color: Colors.textMuted, fontSize: 9, fontWeight: '700' },
  shapeToggleTxtOn: { color: Colors.primary },
});
