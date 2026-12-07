import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api, type Deal, type Pipeline, type PipelineColumn, type Stage } from "../api";
import { applyMove } from "../board";
import { Modal } from "../components/ConfirmDialog";
import { StagePill } from "../components/StagePill";
import { DealForm, type Payload } from "../forms";
import { date, money, percent } from "../format";
import { STAGES, STAGE_BY_NAME } from "../stages";

const COLUMN_PREFIX = "column:";
const CARD_PREFIX = "deal:";

interface MoveVars {
  dealId: number;
  stage: Stage;
  position: number;
}

function DealCard({ deal, onMove, busy }: { deal: Deal; onMove: (stage: Stage) => void; busy: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `${CARD_PREFIX}${deal.id}`,
    data: { stage: deal.stage },
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const closed = !STAGE_BY_NAME[deal.stage].isOpen;
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card${isDragging ? " dragging" : ""}`}
      {...attributes}
      {...listeners}
    >
      <div className="name">
        <Link to={`/deals/${deal.id}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          {deal.name}
        </Link>
      </div>
      <div className="org">{deal.organization?.name ?? "No organization"}</div>
      <div className="meta">
        <span className="num">{money(deal.value_cents)}</span>
        <span className="num" style={{ color: "var(--muted)" }}>
          {closed ? deal.stage : percent(deal.probability)}
        </span>
      </div>
      {deal.expected_close_date ? <div className="num when">{date(deal.expected_close_date)}</div> : null}
      {deal.is_late ? (
        <div className="late">
          <span className="pill rasp">Late</span>
        </div>
      ) : null}
      {/* Keyboard path: hidden until the card is hovered or has keyboard focus. */}
      <div
        className="stage-move"
        role="presentation"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <label className="sr-only" htmlFor={`move-${deal.id}`}>
          Move {deal.name} to stage
        </label>
        <select
          id={`move-${deal.id}`}
          value={deal.stage}
          disabled={busy}
          onChange={(event) => onMove(event.target.value as Stage)}
          style={{ width: "100%", fontSize: 12 }}
        >
          {STAGES.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function BoardColumn({
  column,
  onMove,
  onAdd,
  busy,
}: {
  column: PipelineColumn;
  onMove: (dealId: number, stage: Stage) => void;
  onAdd: (stage: Stage) => void;
  busy: boolean;
}) {
  const info = STAGE_BY_NAME[column.stage];
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN_PREFIX}${column.stage}` });
  const won = column.stage === "Won";
  return (
    <div ref={setNodeRef} className={`column${isOver ? " over" : ""}`} aria-label={`${column.stage} column`}>
      <div className={`column-head${won ? " won-head" : ""}`}>
        {won ? <span className="pill">Won ✓</span> : <StagePill stage={column.stage} />}
        <div className="totals">
          <b>{column.count}</b> {column.count === 1 ? "deal" : "deals"} ·{" "}
          <b className="num">{money(column.value_cents)}</b>
        </div>
        <div className="totals">
          {info.isOpen ? (
            <>
              Expected <b className="num">{money(column.expected_cents ?? 0)}</b>
            </>
          ) : (
            "Expected revenue not counted"
          )}
        </div>
      </div>
      <SortableContext items={column.deals.map((d) => `${CARD_PREFIX}${d.id}`)} strategy={verticalListSortingStrategy}>
        {column.deals.map((deal) => (
          <DealCard key={deal.id} deal={deal} busy={busy} onMove={(stage) => onMove(deal.id, stage)} />
        ))}
      </SortableContext>
      <button type="button" className="add-deal" onClick={() => onAdd(column.stage)}>
        + Add deal
      </button>
    </div>
  );
}

export function PipelineBoard() {
  const queryClient = useQueryClient();
  const pipeline = useQuery({ queryKey: ["pipeline"], queryFn: () => api.get<Pipeline>("/api/pipeline") });
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState<Stage | null>(null);

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["pipeline"] });
    void queryClient.invalidateQueries({ queryKey: ["deals"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const move = useMutation({
    mutationFn: ({ dealId, stage, position }: MoveVars) => api.post(`/api/deals/${dealId}/move`, { stage, position }),
    onMutate: async (vars) => {
      setNotice(null);
      await queryClient.cancelQueries({ queryKey: ["pipeline"] });
      const previous = queryClient.getQueryData<Pipeline>(["pipeline"]);
      if (previous) {
        queryClient.setQueryData<Pipeline>(["pipeline"], applyMove(previous, vars.dealId, vars.stage, vars.position));
      }
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["pipeline"], context.previous);
      setNotice(error instanceof Error ? `The deal was not moved. ${error.message}` : "The deal was not moved.");
    },
    onSettled: refreshAll,
  });

  const addDeal = async (payload: Payload) => {
    await api.post("/api/deals", payload);
    setAdding(null);
    refreshAll();
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const data = pipeline.data;

  const requestMove = (dealId: number, stage: Stage) => {
    if (!data) return;
    const target = data.columns.find((c) => c.stage === stage);
    const current = data.columns.flatMap((c) => c.deals).find((d) => d.id === dealId);
    if (!target || !current || current.stage === stage) return;
    move.mutate({ dealId, stage, position: target.deals.length });
  };

  const onDragEnd = (event: DragEndEvent) => {
    if (!data || !event.over) return;
    const dealId = Number(String(event.active.id).slice(CARD_PREFIX.length));
    const overId = String(event.over.id);

    let stage: Stage;
    let position: number;
    if (overId.startsWith(COLUMN_PREFIX)) {
      stage = overId.slice(COLUMN_PREFIX.length) as Stage;
      position = data.columns.find((c) => c.stage === stage)?.deals.length ?? 0;
    } else {
      const overDealId = Number(overId.slice(CARD_PREFIX.length));
      const column = data.columns.find((c) => c.deals.some((d) => d.id === overDealId));
      if (!column) return;
      stage = column.stage;
      position = column.deals.findIndex((d) => d.id === overDealId);
    }

    const current = data.columns.flatMap((c) => c.deals).find((d) => d.id === dealId);
    if (!current) return;
    if (current.stage === stage) {
      const column = data.columns.find((c) => c.stage === stage)!;
      const from = column.deals.findIndex((d) => d.id === dealId);
      if (from === position) return;
    }
    move.mutate({ dealId, stage, position });
  };

  if (pipeline.isError) return <p className="empty">The pipeline could not be loaded.</p>;
  if (!data) return <p className="empty">Loading…</p>;

  const open = data.open;

  return (
    <section className="section">
      <div className="head">
        <div>
          <h1>Pipeline</h1>
          <p className="sub">Drag a deal to move it to another stage.</p>
        </div>
      </div>
      <div className="panel">
        <div className="board-totals">
          <div className="stat">
            <div className="label">Open pipeline</div>
            <div className="value num">{money(open.value_cents)}</div>
          </div>
          <div className="stat">
            <div className="label">Expected revenue</div>
            <div className="value num">{money(open.expected_cents)}</div>
          </div>
          <div className="stat">
            <div className="label">Open deals</div>
            <div className="value num">{open.count}</div>
          </div>
        </div>
        {notice ? (
          <p className="field error" role="alert" style={{ marginTop: 12 }}>
            {notice}
          </p>
        ) : null}
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
          <div className="board">
            {data.columns.map((column) => (
              <BoardColumn
                key={column.stage}
                column={column}
                busy={move.isPending}
                onMove={requestMove}
                onAdd={setAdding}
              />
            ))}
          </div>
        </DndContext>
      </div>
      {adding !== null ? (
        <Modal title="Add deal" onClose={() => setAdding(null)}>
          <DealForm defaultStage={adding} save={addDeal} onCancel={() => setAdding(null)} />
        </Modal>
      ) : null}
    </section>
  );
}
