import React, { useState, useMemo } from "react";
import { Plus, Trash2, Pencil, X, FileSpreadsheet } from "lucide-react";
import { PALETTE } from "../constants.js";
import { formatBRL, formatDateBR } from "../utils.js";
import { EntryForm } from "./EntryForm.jsx";
import { ColumnFilterDropdown } from "./ColumnFilterDropdown.jsx";
import { ConfirmDialog } from "./ConfirmDialog.jsx";

const iconBtnStyle = {
  background: "transparent",
  border: "none",
  cursor: "pointer",
  padding: 8,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 6,
};

const COLUNAS_EXTRATO = [
  { key: "data", label: "Data", align: "left", format: (v) => formatDateBR(v), filterable: true },
  { key: "nivel", label: "Ativo", align: "left", format: (v) => v, filterable: true },
  { key: "tipo", label: "Classe", align: "left", format: (v) => v, filterable: true },
  { key: "valorPago", label: "Valor Pago", align: "right", format: (v) => formatBRL(v) },
  { key: "quantidade", label: "Quantidade", align: "right", format: (v) => String(v) },
  { key: "valorInvestido", label: "Valor Investido", align: "right", format: (v) => formatBRL(v) },
  { key: "rentabilidade", label: "Rentabilidade", align: "right", format: (v) => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%` },
];

const FORMATO_BRL = '"R$" #,##0.00;[Red]-"R$" #,##0.00';

// Mesmas colunas da tabela do extrato, com tipos e formatos nativos do Excel
const COLUNAS_PLANILHA = [
  { header: "Data", width: 12, cell: (e) => ({ value: new Date(e.data), type: Date, format: "dd/mm/yyyy" }) },
  { header: "Ativo", width: 28, cell: (e) => ({ value: e.nivel, type: String }) },
  { header: "Classe", width: 16, cell: (e) => ({ value: e.tipo, type: String }) },
  { header: "Valor Pago", width: 16, cell: (e) => ({ value: Number(e.valorPago), type: Number, format: FORMATO_BRL }) },
  { header: "Quantidade", width: 12, cell: (e) => ({ value: Number(e.quantidade), type: Number }) },
  { header: "Valor Investido", width: 18, cell: (e) => ({ value: Number(e.valorInvestido), type: Number, format: FORMATO_BRL }) },
  { header: "Rentabilidade", width: 14, cell: (e) => ({ value: Number(e.rentabilidade) / 100, type: Number, format: "+0.00%;-0.00%;0.00%" }) },
];

async function exportarExtratoExcel(entries) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const cabecalho = COLUNAS_PLANILHA.map((c) => ({ value: c.header, fontWeight: "bold", backgroundColor: "#E8D9A8" }));
  const linhas = entries.map((e) => COLUNAS_PLANILHA.map((c) => c.cell(e)));
  const hoje = new Date().toISOString().slice(0, 10);
  await writeXlsxFile([cabecalho, ...linhas], {
    sheet: "Extrato",
    columns: COLUNAS_PLANILHA.map((c) => ({ width: c.width })),
    stickyRowsCount: 1,
  }).toFile(`extrato-lancamentos-${hoje}.xlsx`);
}

// Venda: recebido (|valorPago| × quantidade) menos o custo que saiu da posição (valorReinvestido é negativo)
function resultadoDaVenda(e) {
  return Math.abs(Number(e.valorPago)) * Number(e.quantidade) + Number(e.valorReinvestido);
}

const GRID_COLUNAS =
  "minmax(85px, 0.85fr) minmax(110px, 1.1fr) minmax(85px, 0.85fr) minmax(100px, 1fr) minmax(75px, 0.75fr) minmax(105px, 1.05fr) minmax(115px, 1.15fr) 55px";

export function LancamentosTab({
  sortedEntries,
  openEditForm,
  handleDelete,
  openNewForm,
  formOpen,
  form,
  setForm,
  handleSubmit,
  saving,
  closeForm,
  error,
  ativosList,
}) {
  const [filters, setFilters] = useState({});
  const [pendingDelete, setPendingDelete] = useState(null);
  const [exportando, setExportando] = useState(false);

  async function handleExportar() {
    if (exportando) return;
    setExportando(true);
    try {
      await exportarExtratoExcel(sortedEntries);
    } catch (e) {
      alert("Não foi possível gerar o extrato em Excel.");
    } finally {
      setExportando(false);
    }
  }

  function confirmDelete() {
    if (pendingDelete) handleDelete(pendingDelete.id);
    setPendingDelete(null);
  }

  const opcoesPorColuna = useMemo(() => {
    const map = {};
    COLUNAS_EXTRATO.filter((col) => col.filterable).forEach((col) => {
      const unicos = Array.from(new Set(sortedEntries.map((e) => e[col.key])));
      unicos.sort((a, b) => {
        if (typeof a === "number" && typeof b === "number") return a - b;
        return String(a).localeCompare(String(b), "pt-BR");
      });
      map[col.key] = unicos;
    });
    return map;
  }, [sortedEntries]);

  const entriesFiltradas = sortedEntries.filter((e) =>
    COLUNAS_EXTRATO.every((col) => {
      const sel = filters[col.key];
      return !sel || sel.has(e[col.key]);
    })
  );

  const filtrosAtivos = Object.values(filters).some((s) => s);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
        <div className="display" style={{ fontSize: 18, fontWeight: 500 }}>
          Extrato de lançamentos
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={handleExportar}
            disabled={exportando || sortedEntries.length === 0}
            title="Baixar todos os lançamentos em Excel"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "transparent",
              color: PALETTE.accent,
              border: `1px solid ${PALETTE.accent}`,
              borderRadius: 6,
              padding: "8px 14px",
              fontFamily: "'Hanken Grotesk', sans-serif",
              fontWeight: 600,
              fontSize: 13,
              cursor: exportando || sortedEntries.length === 0 ? "default" : "pointer",
              opacity: exportando || sortedEntries.length === 0 ? 0.6 : 1,
            }}
          >
            <FileSpreadsheet size={15} /> {exportando ? "Gerando..." : "Extrato"}
          </button>
          <button
            onClick={openNewForm}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: PALETTE.accent,
              color: PALETTE.onAccent,
              border: "none",
              borderRadius: 6,
              padding: "8px 14px",
              fontFamily: "'Hanken Grotesk', sans-serif",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <Plus size={15} /> Novo lançamento
          </button>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <div style={{ fontSize: 11.5, color: PALETTE.textMuted }}>
          {entriesFiltradas.length} de {sortedEntries.length} lançamento{sortedEntries.length !== 1 ? "s" : ""}
        </div>
        {filtrosAtivos && (
          <button
            onClick={() => setFilters({})}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              background: "transparent",
              border: `1px solid ${PALETTE.line}`,
              color: PALETTE.accent,
              borderRadius: 6,
              padding: "4px 10px",
              fontSize: 11.5,
              fontFamily: "'Hanken Grotesk', sans-serif",
              cursor: "pointer",
            }}
          >
            <X size={12} /> Limpar filtros
          </button>
        )}
      </div>

      {formOpen && (
        <EntryForm
          form={form}
          setForm={setForm}
          onSubmit={handleSubmit}
          onCancel={closeForm}
          error={error}
          isEdit={!!form.id}
          ativosList={ativosList}
          saving={saving}
          entries={sortedEntries}
        />
      )}

      <div
        className="card-surface"
        style={{
          background: PALETTE.surface,
          borderRadius: 10,
          border: `1px solid ${PALETTE.line}`,
          overflow: "hidden",
          overflowX: "auto",
        }}
      >
        {entriesFiltradas.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: PALETTE.textMuted, fontSize: 14 }}>
            {sortedEntries.length === 0
              ? 'Nenhum lançamento ainda. Clique em "Novo lançamento" para começar.'
              : "Nenhum lançamento encontrado para esse filtro."}
          </div>
        ) : (
          <div style={{ minWidth: 860 }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: GRID_COLUNAS,
                gap: 10,
                padding: "10px 16px",
                borderBottom: `1px solid ${PALETTE.line}`,
                background: PALETTE.surfaceAlt,
              }}
            >
              {COLUNAS_EXTRATO.map((col) => (
                <div
                  key={col.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    justifyContent: col.align === "right" ? "flex-end" : "flex-start",
                    fontSize: 12,
                    fontFamily: "'Hanken Grotesk', sans-serif",
                    fontWeight: 500,
                    color: PALETTE.textMuted,
                  }}
                >
                  {col.filterable && col.align === "right" && (
                    <ColumnFilterDropdown
                      options={opcoesPorColuna[col.key]}
                      format={col.format}
                      selectedSet={filters[col.key]}
                      onApply={(next) => setFilters((f) => ({ ...f, [col.key]: next }))}
                    />
                  )}
                  <span>{col.label}</span>
                  {col.filterable && col.align !== "right" && (
                    <ColumnFilterDropdown
                      options={opcoesPorColuna[col.key]}
                      format={col.format}
                      selectedSet={filters[col.key]}
                      onApply={(next) => setFilters((f) => ({ ...f, [col.key]: next }))}
                    />
                  )}
                </div>
              ))}
              <div />
            </div>
            {entriesFiltradas.map((e, i) => (
              <div
                key={e.id}
                className="ledger-row"
                style={{
                  display: "grid",
                  gridTemplateColumns: GRID_COLUNAS,
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 16px",
                  borderBottom: i < entriesFiltradas.length - 1 ? `1px solid ${PALETTE.line}` : "none",
                  fontSize: 14,
                }}
              >
                <div className="num" style={{ color: PALETTE.textMuted, fontSize: 13 }}>
                  {formatDateBR(e.data)}
                </div>
                <div style={{ fontWeight: 600 }}>
                  {e.nivel}
                </div>
                <div style={{ fontSize: 13, color: PALETTE.textMuted, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  {e.tipo}
                  {e.saque ? (
                    <span
                      style={{
                        padding: "1px 7px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: PALETTE.crimsonText,
                        background: "rgba(235, 138, 122, 0.12)",
                      }}
                    >
                      Venda
                    </span>
                  ) : null}
                  {e.saque && e.tipo !== "Renda Fixa"
                    ? (() => {
                        const resultado = resultadoDaVenda(e);
                        return (
                          <span
                            className="num"
                            title="Resultado da venda: valor recebido − custo (preço médio)"
                            style={{ fontSize: 12, color: resultado >= 0 ? PALETTE.emerald : PALETTE.crimsonText }}
                          >
                            {resultado >= 0 ? "+" : ""}
                            {formatBRL(resultado)}
                          </span>
                        );
                      })()
                    : null}
                </div>
                <div className="num" style={{ textAlign: "right" }}>
                  {formatBRL(e.valorPago)}
                </div>
                <div className="num" style={{ textAlign: "right", color: PALETTE.textMuted }}>
                  {String(e.quantidade).replace(".", ",")}
                </div>
                <div className="num" style={{ textAlign: "right", fontWeight: 600, color: e.valorInvestido < 0 ? PALETTE.crimsonText : PALETTE.textPrimary }}>
                  {formatBRL(e.valorInvestido)}
                </div>
                <div
                  className="num"
                  style={{
                    textAlign: "right",
                    color: !e.rentabilidade ? PALETTE.textMuted : e.rentabilidade > 0 ? PALETTE.emerald : PALETTE.crimsonText,
                  }}
                >
                  {e.rentabilidade ? `${e.rentabilidade > 0 ? "+" : ""}${e.rentabilidade.toFixed(2).replace(".", ",")}%` : "—"}
                </div>
                <div
                  className="row-actions"
                  style={{
                    display: "flex",
                    gap: 6,
                    justifyContent: "flex-end",
                    transition: "opacity 0.15s",
                  }}
                >
                  <button onClick={() => openEditForm(e)} style={iconBtnStyle} aria-label="Editar">
                    <Pencil size={14} color={PALETTE.textMuted} />
                  </button>
                  <button onClick={() => setPendingDelete(e)} style={iconBtnStyle} aria-label="Excluir">
                    <Trash2 size={14} color={PALETTE.crimson} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Excluir lançamento"
          message={`Deseja realmente excluir o lançamento de ${pendingDelete.nivel} em ${formatDateBR(pendingDelete.data)}?`}
          confirmLabel="Sim, excluir"
          cancelLabel="Não"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
