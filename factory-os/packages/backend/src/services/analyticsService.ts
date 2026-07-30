import type { PoolClient } from "pg";

export async function getDashboardKpi(db: PoolClient, tenantId: string) {
  const [{ rows: activeWo }, { rows: completedToday }, { rows: quality }, { rows: downtimeToday }, { rows: activeDt }] =
    await Promise.all([
      db.query(
        `SELECT COUNT(*)::int AS count,
                COALESCE(SUM(quantity_produced), 0)::int AS produced,
                COALESCE(SUM(quantity_ordered), 0)::int AS ordered
         FROM work_orders
         WHERE tenant_id = $1 AND status = 'IN_PROGRESS'`,
        [tenantId],
      ),
      db.query(
        `SELECT COUNT(*)::int AS count
         FROM work_orders
         WHERE tenant_id = $1 AND status = 'COMPLETED' AND updated_at::date = CURRENT_DATE`,
        [tenantId],
      ),
      db.query(
        `SELECT COALESCE(SUM(good_quantity), 0)::int AS total_good,
                COALESCE(SUM(reject_quantity), 0)::int AS total_reject
         FROM production_logs
         WHERE tenant_id = $1 AND logged_at::date = CURRENT_DATE`,
        [tenantId],
      ),
      db.query(
        `SELECT COALESCE(SUM(duration_minutes), 0)::float8 AS total_minutes,
                COUNT(*)::int AS event_count
         FROM downtime_events
         WHERE tenant_id = $1 AND started_at::date = CURRENT_DATE`,
        [tenantId],
      ),
      db.query(
        `SELECT e.machine_name, r.reason, e.started_at
         FROM downtime_events e
         LEFT JOIN downtime_reasons r ON r.id = e.reason_id AND r.tenant_id = e.tenant_id
         WHERE e.tenant_id = $1 AND e.ended_at IS NULL
         ORDER BY e.started_at DESC`,
        [tenantId],
      ),
    ]);

  const prodPlan = {
    produced: activeWo[0].produced,
    ordered: activeWo[0].ordered,
    percentage:
      activeWo[0].ordered > 0
        ? Math.round((activeWo[0].produced / activeWo[0].ordered) * 1000) / 10
        : 0,
  };

  const totalGood = quality[0].total_good;
  const totalReject = quality[0].total_reject;
  const totalQty = totalGood + totalReject;

  return {
    activeWorkOrders: activeWo[0].count,
    completedToday: completedToday[0].count,
    productionVsPlan: prodPlan,
    qualityYield: {
      totalGood,
      totalReject,
      yieldPercentage:
        totalQty > 0
          ? Math.round((totalGood / totalQty) * 1000) / 10
          : 100,
    },
    downtimeToday: {
      totalMinutes: Math.round(downtimeToday[0].total_minutes * 10) / 10,
      eventCount: downtimeToday[0].event_count,
    },
    activeDowntimes: activeDt,
  };
}

export async function getAndonBoard(db: PoolClient, tenantId: string) {
  const { rows: activeWos } = await db.query(
    `SELECT id, order_number, part_number, quantity_produced, quantity_ordered, priority
     FROM work_orders
     WHERE tenant_id = $1 AND status = 'IN_PROGRESS'
     ORDER BY
       CASE priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'NORMAL' THEN 2 ELSE 3 END,
       created_at ASC`,
    [tenantId],
  );

  if (activeWos.length === 0) return [];

  const ids = activeWos.map((_: any) => _.id);

  const { rows: routingRows } = await db.query(
    `SELECT wr.work_order_id, wr.status, wr.sequence_number, wr.operator_id,
            ps.name AS step_name,
            u.full_name AS operator_name
     FROM work_order_routing wr
     LEFT JOIN process_steps ps ON ps.id = wr.step_id AND ps.tenant_id = wr.tenant_id
     LEFT JOIN users u ON u.id = wr.operator_id AND u.tenant_id = wr.tenant_id
     WHERE wr.work_order_id = ANY($1::uuid[]) AND wr.tenant_id = $2
     ORDER BY wr.work_order_id, wr.sequence_number`,
    [ids, tenantId],
  );

  const routingByWo: Record<string, any[]> = {};
  for (const r of routingRows) {
    if (!routingByWo[r.work_order_id]) routingByWo[r.work_order_id] = [];
    routingByWo[r.work_order_id].push(r);
  }

  return activeWos.map((wo: any) => {
    const steps = routingByWo[wo.id] || [];
    const currentStep =
      steps.find((s: any) => s.status === "IN_PROGRESS") ||
      steps.find((s: any) => s.status === "PENDING") ||
      null;

    return {
      orderNumber: wo.order_number,
      partNumber: wo.part_number || null,
      currentStep: currentStep
        ? {
            stepName: currentStep.step_name,
            status: currentStep.status,
            operatorName: currentStep.operator_name || null,
          }
        : null,
      progress: {
        produced: Number(wo.quantity_produced),
        ordered: Number(wo.quantity_ordered),
        percentage:
          Number(wo.quantity_ordered) > 0
            ? Math.round((Number(wo.quantity_produced) / Number(wo.quantity_ordered)) * 1000) / 10
            : 0,
      },
      priority: wo.priority,
    };
  });
}

export async function getDailyProductionChart(
  db: PoolClient,
  tenantId: string,
  days: number = 7,
) {
  const { rows } = await db.query(
    `SELECT logged_at::date AS date,
            COALESCE(SUM(good_quantity), 0)::int AS good_quantity,
            COALESCE(SUM(reject_quantity), 0)::int AS reject_quantity
     FROM production_logs
     WHERE tenant_id = $1 AND logged_at >= CURRENT_DATE - $2::int
     GROUP BY logged_at::date
     ORDER BY logged_at::date ASC`,
    [tenantId, days],
  );
  return rows;
}

export async function getDowntimePareto(
  db: PoolClient,
  tenantId: string,
  days: number = 7,
) {
  const { rows } = await db.query(
    `SELECT COALESCE(r.reason, 'Unknown') AS reason,
            COALESCE(SUM(e.duration_minutes), 0)::float8 AS total_minutes,
            COUNT(*)::int AS count
     FROM downtime_events e
     LEFT JOIN downtime_reasons r ON r.id = e.reason_id AND r.tenant_id = e.tenant_id
     WHERE e.tenant_id = $1 AND e.started_at >= CURRENT_DATE - $2::int
     GROUP BY r.reason
     ORDER BY total_minutes DESC`,
    [tenantId, days],
  );
  return rows;
}
