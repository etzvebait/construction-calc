import React, { useState, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, Dimensions, TouchableOpacity,
  Platform, TextInput, PanResponder,
} from 'react-native';
import Svg, { Line as SvgLine, Circle, Text as SvgText, Rect, G } from 'react-native-svg';
import { Colors } from '../../../constants/colors';
import { Button } from '../../../components/ui/Button';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { useUnits } from '../../../hooks/useUnits';
import { useSettingsStore } from '../../../store/useSettingsStore';

const { width: SW, height: SH } = Dimensions.get('window');
const GRID = 20;
// Header ~50px + toolbar ~52px + tab bar ~65px + status ~14px
const CANVAS_H = SH - 230;

interface Seg { id: number; x1: number; y1: number; x2: number; y2: number }
interface Pt { x: number; y: number }

function snap(v: number) { return Math.round(v / GRID) * GRID; }

export default function CanvasScreen() {
  const { fmtLength, isImperial, lengthLabel } = useUnits();
  const { defaultShowGrid } = useSettingsStore();

  const [lines, setLines]             = useState<Seg[]>([]);
  const [drawStart, setDrawStart]     = useState<Pt | null>(null);
  const [cursor, setCursor]           = useState<Pt | null>(null);
  const [pendingId, setPendingId]     = useState<number | null>(null);
  const [editingId, setEditingId]     = useState<number | null>(null);
  const [lengthInput, setLengthInput] = useState('');
  const [hoveredId, setHoveredId]     = useState<number | null>(null);
  const [pan, setPan]                 = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid]       = useState(defaultShowGrid);
  const [gridScale, setGridScale]     = useState(1);
  const [gridScaleInput, setGridScaleInput] = useState('1');
  const [nativeMode, setNativeMode]   = useState<'draw' | 'pan'>('draw');

  const idRef        = useRef(0);
  const inputRef     = useRef<TextInput>(null);
  const nativeModeRef = useRef(nativeMode);
  nativeModeRef.current = nativeMode;
  const nativePanRef = useRef({ lastDx: 0, lastDy: 0 });
  const webDragRef   = useRef<{
    startCX: number; startCY: number;
    startPX: number; startPY: number;
    moved: boolean;
  } | null>(null);

  const mmPerUnit  = isImperial ? 304.8 : 1000;
  const mmPerPixel = (gridScale * mmPerUnit) / GRID;

  // ─── helpers ─────────────────────────────────────────────────────────────────

  function segMm(s: Seg) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    return Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
  }

  function mmToStr(mm: number) {
    return isImperial ? (mm / 304.8).toFixed(2) : (mm / 1000).toFixed(3);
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

  // Returns the line whose label pill the world-point (wx,wy) falls inside
  function hitLabel(wx: number, wy: number): Seg | null {
    for (const s of lines) {
      const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
      const hw = fmtLength(segMm(s)).length * 7 / 2 + 18; // half-width incl. pencil icon
      if (Math.abs(wx - mx) < hw && Math.abs(wy - my) < 14) return s;
    }
    return null;
  }

  // ─── edit actions ─────────────────────────────────────────────────────────────

  const activeId = pendingId ?? editingId;

  function openEdit(s: Seg) {
    if (pendingId !== null) return;
    setLengthInput(mmToStr(segMm(s)));
    setEditingId(s.id);
    setTimeout(() => inputRef.current?.focus(), 60);
  }

  function cancelEdit() {
    if (pendingId !== null) setLines(prev => prev.filter(s => s.id !== pendingId));
    setPendingId(null);
    setEditingId(null);
    setLengthInput('');
  }

  function confirmEdit(id: number) {
    applyLength(id, lengthInput);
    setPendingId(null);
    setEditingId(null);
    setLengthInput('');
  }

  // ─── world-space tap (called by both web and native) ──────────────────────────

  function handleTap(wx: number, wy: number) {
    // While edit panel is open: click on label → switch edit; click elsewhere → close
    if (editingId !== null) {
      const hit = hitLabel(wx, wy);
      if (hit) openEdit(hit); else cancelEdit();
      return;
    }
    if (pendingId !== null) return; // must resolve pending first

    // Click on an existing label → open edit
    const hit = hitLabel(wx, wy);
    if (hit) { openEdit(hit); return; }

    // Normal draw: first click = start, second click = end → open length input
    const sx = snap(wx), sy = snap(wy);
    if (drawStart === null) {
      setDrawStart({ x: sx, y: sy });
    } else {
      const id = idRef.current++;
      const dx = sx - drawStart.x, dy = sy - drawStart.y;
      const mm = Math.sqrt(dx * dx + dy * dy) * mmPerPixel;
      setLines(prev => [...prev, { id, x1: drawStart.x, y1: drawStart.y, x2: sx, y2: sy }]);
      setDrawStart(null);
      setCursor(null);
      setLengthInput(mmToStr(mm));
      setPendingId(id);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }

  // ─── web mouse handlers ───────────────────────────────────────────────────────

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
    const wx = sx + pan.x, wy = sy + pan.y;

    // Drag-to-pan
    if (webDragRef.current) {
      const dx = e.clientX - webDragRef.current.startCX;
      const dy = e.clientY - webDragRef.current.startCY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        webDragRef.current.moved = true;
        setPan({ x: webDragRef.current.startPX - dx, y: webDragRef.current.startPY - dy });
        return; // skip cursor + hover update while panning
      }
    }

    // Rubber-band line preview
    if (drawStart !== null) setCursor({ x: snap(wx), y: snap(wy) });

    // Hover detection for label highlight + pencil icon
    const hov = lines.find(s => {
      const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
      const hw = fmtLength(segMm(s)).length * 7 / 2 + 18;
      return Math.abs(wx - mx) < hw && Math.abs(wy - my) < 14;
    });
    setHoveredId(hov?.id ?? null);
  }

  function webMouseUp(e: any) {
    const ref = webDragRef.current;
    webDragRef.current = null;
    if (!ref || ref.moved) return; // ignore drag releases
    const rect = e.currentTarget?.getBoundingClientRect?.();
    if (rect) handleTap(e.clientX - rect.left + pan.x, e.clientY - rect.top + pan.y);
  }

  // ─── native PanResponder (pan mode only) ──────────────────────────────────────

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => nativeModeRef.current === 'pan',
    onMoveShouldSetPanResponder:  () => nativeModeRef.current === 'pan',
    onPanResponderGrant: () => { nativePanRef.current = { lastDx: 0, lastDy: 0 }; },
    onPanResponderMove: (_, gs) => {
      const ddx = gs.dx - nativePanRef.current.lastDx;
      const ddy = gs.dy - nativePanRef.current.lastDy;
      nativePanRef.current = { lastDx: gs.dx, lastDy: gs.dy };
      setPan(p => ({ x: p.x - ddx, y: p.y - ddy }));
    },
  }), []); // eslint-disable-line

  // ─── grid lines (recomputed only when pan or showGrid changes) ────────────────

  const gridLines = useMemo(() => {
    if (!showGrid) return null;
    const x0 = Math.floor(pan.x / GRID) * GRID;
    const y0 = Math.floor(pan.y / GRID) * GRID;
    const x1 = pan.x + SW + GRID, y1 = pan.y + CANVAS_H + GRID;
    const els: React.ReactElement[] = [];
    for (let x = x0; x <= x1; x += GRID)
      els.push(<SvgLine key={`v${x}`} x1={x} y1={y0} x2={x} y2={y1}
        stroke={Colors.border} strokeWidth={0.5} />);
    for (let y = y0; y <= y1; y += GRID)
      els.push(<SvgLine key={`h${y}`} x1={x0} y1={y} x2={x1} y2={y}
        stroke={Colors.border} strokeWidth={0.5} />);
    return els;
  }, [pan.x, pan.y, showGrid]);

  // ─── SVG scene ────────────────────────────────────────────────────────────────

  const scene = (
    <Svg
      width={SW}
      height={CANVAS_H}
      viewBox={`${pan.x} ${pan.y} ${SW} ${CANVAS_H}`}
    >
      {gridLines}

      {/* Rubber-band line while placing */}
      {drawStart && cursor && (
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

      {/* Independent line segments */}
      {lines.map(s => {
        const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
        const label  = fmtLength(segMm(s));
        const labelW = label.length * 7 + 10;
        const labelH = 18;
        const isActive = activeId === s.id;
        const isHov    = hoveredId === s.id;
        const color = isActive ? Colors.area : isHov ? Colors.primary : Colors.text;
        const pillFill = isActive ? Colors.area : isHov ? Colors.primary : 'rgba(0,0,0,0.72)';
        const iconCx = mx + labelW / 2 + 14;

        return (
          <G
            key={s.id}
            onPress={() => {
              // native draw mode: tap line to edit
              if (Platform.OS !== 'web' && nativeModeRef.current === 'draw') openEdit(s);
            }}
          >
            <SvgLine
              x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
              stroke={color} strokeWidth={isHov || isActive ? 2.5 : 2}
            />
            <Circle cx={s.x1} cy={s.y1} r={4} fill={color} />
            <Circle cx={s.x2} cy={s.y2} r={4} fill={color} />

            {/* Length label pill — click/tap opens edit */}
            <Rect
              x={mx - labelW / 2} y={my - labelH / 2}
              width={labelW} height={labelH} rx={4}
              fill={pillFill}
            />
            <SvgText
              x={mx} y={my + 5}
              fill={Colors.text} fontSize={10} fontWeight="600" textAnchor="middle"
            >
              {label}
            </SvgText>

            {/* Pencil icon — appears on hover (web) or while active */}
            {(isHov || isActive) && (
              <G>
                <Circle cx={iconCx} cy={my} r={9} fill={Colors.surface} />
                <SvgText
                  x={iconCx} y={my + 4}
                  fill={Colors.primary} fontSize={12} textAnchor="middle"
                >
                  ✎
                </SvgText>
              </G>
            )}
          </G>
        );
      })}
    </Svg>
  );

  // ─── render ──────────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <HeaderBar title="Sketch" />
      {/* Toolbar */}
      <View style={styles.toolbar}>
        {/* Grid scale */}
        <View style={styles.scaleRow}>
          <Text style={styles.scaleLbl}>1 grid = </Text>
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
          <Text style={styles.scaleLbl}> {lengthLabel}</Text>
        </View>

        {/* Grid toggle */}
        <TouchableOpacity
          style={[styles.toolBtn, showGrid && styles.toolBtnOn]}
          onPress={() => setShowGrid(v => !v)}
        >
          <Text style={[styles.toolBtnTxt, showGrid && styles.toolBtnTxtOn]}># Grid</Text>
        </TouchableOpacity>

        {/* Draw / Pan toggle — native only */}
        {Platform.OS !== 'web' && (
          <View style={styles.modeWrap}>
            <TouchableOpacity
              style={[styles.modeBtn, nativeMode === 'draw' && styles.modeBtnOn]}
              onPress={() => setNativeMode('draw')}
            >
              <Text style={styles.modeTxt}>✏</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, nativeMode === 'pan' && styles.modeBtnOn]}
              onPress={() => setNativeMode('pan')}
            >
              <Text style={styles.modeTxt}>✋</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Status hint */}
        <Text style={styles.hint} numberOfLines={1}>
          {drawStart ? 'Click end point' : activeId !== null ? '' : 'Click to draw'}
        </Text>

        <Button title="Reset" size="sm" variant="secondary" onPress={() => {
          setLines([]); setDrawStart(null); setCursor(null);
          setPan({ x: 0, y: 0 }); setPendingId(null);
          setEditingId(null); setLengthInput('');
        }} />
      </View>

      {/* Canvas area */}
      <View style={styles.canvasWrap}>

        {/* Length input overlay — appears after placing a line or when editing */}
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
              <Text style={styles.editUnit}>{lengthLabel}</Text>
              <TouchableOpacity style={styles.confirmBtn} onPress={() => confirmEdit(activeId)}>
                <Text style={styles.confirmTxt}>✓</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={cancelEdit}>
                <Text style={styles.cancelTxt}>✗</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {Platform.OS === 'web' ? (
          // Web: drag = pan, click (no move) = draw/edit
          <div
            style={{
              flex: 1,
              cursor: drawStart ? 'crosshair' : 'default',
              userSelect: 'none',
              overflow: 'hidden',
            } as any}
            onMouseDown={webMouseDown}
            onMouseMove={webMouseMove}
            onMouseUp={webMouseUp}
            onMouseLeave={() => { webDragRef.current = null; setHoveredId(null); }}
          >
            {scene}
          </div>
        ) : (
          // Native: panResponder on wrapper; TouchableOpacity inside for draw mode
          <View style={styles.canvas} {...panResponder.panHandlers}>
            {nativeMode === 'draw' && (
              <TouchableOpacity
                activeOpacity={1}
                style={StyleSheet.absoluteFillObject}
                onPress={e => {
                  const { locationX, locationY } = e.nativeEvent;
                  handleTap(locationX + pan.x, locationY + pan.y);
                }}
              >
                {scene}
              </TouchableOpacity>
            )}
            {nativeMode === 'pan' && scene}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // ── toolbar ──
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
  modeBtn: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: Colors.surface },
  modeBtnOn: { backgroundColor: Colors.surfaceElevated },
  modeTxt: { fontSize: 14 },
  hint: { flex: 1, color: Colors.textMuted, fontSize: 11 },

  // ── canvas ──
  canvasWrap: { flex: 1, position: 'relative', overflow: 'hidden' },
  canvas: { flex: 1 },

  // ── edit overlay ──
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
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editInput: {
    flex: 1, color: Colors.text, fontSize: 20, fontWeight: '700',
    backgroundColor: Colors.background,
    borderWidth: 1.5, borderColor: Colors.primary,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
  },
  editUnit: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600', minWidth: 20 },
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
});
