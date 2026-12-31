// Sales report: summary + rows + CSV export (the API emits the CSV directly).
import React, { useEffect, useState } from "react";
import { get, getBlob, fmtBirr, fmtDate } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";
import { translateError, translateMethod, translateProduct, translateStatus, useLang } from "../i18n.js";

export default function Report() {
  const { t, lang } = useLang();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const load = () => {
    setErr(""); setData(null);
    get("/api/v1/seller/reports/sales?days=30", true)
      .then((r) => setData(r.report))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  const exportCsv = async () => {
    setExporting(true);
    setExportErr("");
    try {
      const blob = await getBlob("/api/v1/seller/reports/sales?days=30&format=csv", true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "suuq-sales-report-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      setExportErr(t("csvExportFailed", { error: translateError(error.offline ? "network-failed" : error.message, lang) }));
    } finally {
      setExporting(false);
    }
  };

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!data) return <Loading />;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label={t("salesRows30")} value={data.rowCount} />
        <KPI label={t("totalSales30")} value={fmtBirr(data.totalBirr, lang)} />
      </div>
      <Card
        title={t("salesRows")}
        right={<button type="button" className="btn sm" onClick={exportCsv} disabled={exporting}>{exporting ? t("preparingCsv") : t("exportCsv")}</button>}
      >
        {exportErr && <ErrorBox text={exportErr} />}
        {data.rows.length === 0 ? <Empty text={t("noSales30")} /> : (
          <div className="wrap"><table>
            <thead><tr><th>{t("date")}</th><th>{t("product")}</th><th>{t("quantity")}</th><th>{t("unitPriceColumn")}</th><th>{t("total")}</th><th>{t("method")}</th><th>{t("status")}</th><th>{t("receipt")}</th><th>{t("buyer")}</th></tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.orderId}>
                  <td>{fmtDate(r.date, lang)}</td>
                  <td>{translateProduct(r.product, lang)}</td>
                  <td>{r.quantity} {r.unit}</td>
                  <td>{fmtBirr(r.unitPriceBirr, lang)}</td>
                  <td>{fmtBirr(r.totalBirr, lang)}</td>
                  <td>{translateMethod(r.method, lang)}</td>
                  <td><Badge tone="dim">{translateStatus(r.status, lang)}</Badge></td>
                  <td className="small">{r.receipt || "-"}</td>
                  <td>{r.buyer}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}
