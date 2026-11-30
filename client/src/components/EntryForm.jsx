import React, { useMemo } from "react";
import { X, CircleDollarSign } from "lucide-react";
import { PALETTE, TIPOS } from "../constants.js";
import { parseNumBR, formatBRL } from "../utils.js";
import { AssetSelect } from "./AssetSelect.jsx";

const EPS = 1e-9;

function fmtQtd(n) {
  return Number(n.toFixed(8)).toLocaleString("pt-BR", { maximumFractionDigits: 8 });
}

// Posição do ativo até a data do lançamento (sem contar o próprio lançamento, se for edição):
// quantidade líquida e custo (soma do que entrou menos o custo do que já foi vendido)
function posicaoDoAtivo(entries, nivel, data, idAtual) {
  let qtd = 0;
  let custo = 0;
  if (!nivel || !data) return { qtd, custo };
  for (const e of entries || []) {
    if (e.nivel !== nivel || e.id === idAtual || e.data > data) continue;
    qtd += e.saque ? -Number(e.quantidade) : Number(e.quantidade);
    custo += Number(e.valorReinvestido);
  }
  return { qtd, custo };
}

export function EntryForm({ form, setForm, onSubmit, onCancel, error, isEdit, ativosList, saving, entries }) {
  function set(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }
  const label = { fontSize: 13, color: PALETTE.textMuted, marginBottom: 6, display: "block", fontFamily: "inherit" };
  const input = {
    width: "100%",
    background: PALETTE.bg,
    border: `1px solid ${PALETTE.line}`,
    borderRadius: 6,
    padding: "8px 10px",
    color: PALETTE.textPrimary,
    fontSize: 13,
  };
  const moneyInputWrap = { position: "relative" };
  const moneyPrefix = {
    position: "absolute",
    left: 10,
    top: "50%",
    transform: "translateY(-50%)",
    color: PALETTE.textMuted,
    fontSize: 13,
    pointerEvents: "none",
  };
  const moneyInput = { ...input, paddingLeft: 30 };
  const hint = { fontSize: 11.5, color: PALETTE.textMuted, marginTop: 4 };

  const venda = form.saque === "Sim";
  const isRendaFixa = form.tipo === "Renda Fixa";
  const isTesouro = form.tipo === "Tesouro Direto";
  const quantidadeEfetiva = isRendaFixa ? 1 : parseNumBR(form.quantidade) || 0;
  const valorPagoNum = parseNumBR(form.valorPago) || 0;
  const calculado = valorPagoNum * quantidadeEfetiva;
  const reinvestido = !isRendaFixa && !venda && form.estaReinvestido === "Sim";
  // Compra reinvestida só move dinheiro entre classes: não entra no total investido
  const valorInvestidoExibido = reinvestido ? 0 : calculado;

  // Venda de cotas (Ação, FII, ETF...): o que sai da posição é o custo pelo preço médio
  const vendaDeCotas = venda && !isRendaFixa;
  const posicao = useMemo(
    () => (vendaDeCotas ? posicaoDoAtivo(entries, form.nivel, form.data, form.id) : { qtd: 0, custo: 0 }),
    [vendaDeCotas, entries, form.nivel, form.data, form.id]
  );
  const temPosicao = posicao.qtd > EPS;
  const precoMedio = temPosicao ? posicao.custo / posicao.qtd : 0;
  const qtdVenda = parseNumBR(form.quantidade) || 0;
  const valorDaVenda = valorPagoNum * qtdVenda;
  const custoVendido = Math.abs(qtdVenda - posicao.qtd) < EPS ? posicao.custo : precoMedio * qtdVenda;
  const resultado = valorDaVenda - custoVendido;
  const vendeMaisQueTem = vendaDeCotas && qtdVenda > posicao.qtd + EPS;

  function setOperacao(op) {
    setForm({ ...form, saque: op === "venda" ? "Sim" : "Não", estaReinvestido: op === "venda" ? "Não" : form.estaReinvestido });
  }

  function setTipo(e) {
    const tipo = e.target.value;
    setForm({
      ...form,
      tipo,
      estaReinvestido: tipo === "Renda Fixa" ? "Não" : form.estaReinvestido,
      rentabilidade: tipo === "Tesouro Direto" ? form.rentabilidade : "",
    });
  }

  function venderTudo() {
    setForm({ ...form, quantidade: fmtQtd(posicao.qtd) });
  }

  const readonlyMoneyStyle = (valor, cor) => ({
    ...moneyInput,
    color: cor || (valor < 0 ? PALETTE.crimsonText : PALETTE.accent),
    fontWeight: 600,
    cursor: "not-allowed",
  });
  const fmtValor = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const abaStyle = (ativa) => ({
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "9px 12px",
    borderRadius: 6,
    border: "none",
    cursor: "pointer",
    fontSize: 13.5,
    fontWeight: ativa ? 600 : 500,
    fontFamily: "inherit",
    background: ativa ? PALETTE.surfaceAlt : "transparent",
    color: ativa ? PALETTE.textPrimary : PALETTE.textMuted,
    boxShadow: ativa ? "0 1px 3px rgba(0,0,0,0.35)" : "none",
    transition: "background 0.15s, color 0.15s",
  });

  const titulo = isEdit ? (venda ? "Editar venda" : "Editar lançamento") : venda ? "Nova venda" : "Novo lançamento";

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(8, 9, 11, 0.6)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        zIndex: 2000,
      }}
    >
      <div
        style={{
          background: PALETTE.surfaceAlt,
          border: `1px solid ${PALETTE.line}`,
          borderRadius: 10,
          padding: 24,
          width: 640,
          maxWidth: "100%",
          maxHeight: "calc(100vh - 40px)",
          overflowY: "auto",
          position: "relative",
          boxShadow: "0 24px 60px -16px rgba(0,0,0,0.6)",
        }}
      >
        <button
          onClick={onCancel}
          style={{ position: "absolute", top: 14, right: 14, background: "transparent", border: "none", cursor: "pointer" }}
          aria-label="Fechar"
        >
          <X size={16} color={PALETTE.textMuted} />
        </button>
        <div className="display" style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>
          {titulo}
        </div>

        <div
          role="tablist"
          aria-label="Tipo de operação"
          style={{ display: "flex", gap: 4, padding: 4, marginBottom: 18, background: PALETTE.bg, border: `1px solid ${PALETTE.line}`, borderRadius: 8 }}
        >
          <button type="button" role="tab" aria-selected={!venda} style={abaStyle(!venda)} onClick={() => setOperacao("compra")}>
            <CircleDollarSign size={15} color={PALETTE.emerald} />
            Compra
          </button>
          <button type="button" role="tab" aria-selected={venda} style={abaStyle(venda)} onClick={() => setOperacao("venda")}>
            <CircleDollarSign size={15} color={PALETTE.crimsonText} />
            Venda
          </button>
        </div>

        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 14 }}>
            <div>
              <label style={label} htmlFor="entry-tipo">Classe</label>
              <select id="entry-tipo" style={input} value={form.tipo} onChange={setTipo}>
                {TIPOS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={label} htmlFor="entry-nivel">Ativo</label>
              <AssetSelect
                id="entry-nivel"
                value={form.nivel}
                onChange={(v) => setForm({ ...form, nivel: v })}
                options={ativosList}
                inputStyle={input}
              />
            </div>
            <div>
              <label style={label} htmlFor="entry-data">Data</label>
              <input id="entry-data" type="date" style={input} value={form.data} onChange={set("data")} />
            </div>
            <div>
              <label style={label} htmlFor="entry-valor-pago">
                {!venda ? "Valor Pago" : isRendaFixa ? "Valor resgatado" : "Preço de venda"}
              </label>
              <div style={moneyInputWrap}>
                <span style={moneyPrefix}>R$</span>
                <input id="entry-valor-pago" type="text" inputMode="decimal" style={moneyInput} value={form.valorPago} onChange={set("valorPago")} placeholder="0,00" />
              </div>
              {vendaDeCotas && <div style={hint}>Preço por cota</div>}
            </div>
            {!isRendaFixa && (
              <div>
                <label style={label} htmlFor="entry-quantidade">{venda ? "Quantidade vendida" : "Quantidade"}</label>
                <input
                  id="entry-quantidade"
                  type="text"
                  inputMode="decimal"
                  style={{ ...input, borderColor: vendeMaisQueTem ? PALETTE.crimson : PALETTE.line }}
                  value={form.quantidade}
                  onChange={set("quantidade")}
                  placeholder="0"
                />
                {vendaDeCotas && form.nivel && (
                  <div style={{ ...hint, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {temPosicao ? (
                      <>
                        <span>
                          Você tem {fmtQtd(posicao.qtd)} {posicao.qtd === 1 ? "cota" : "cotas"}
                        </span>
                        <button
                          type="button"
                          onClick={venderTudo}
                          style={{ background: "transparent", border: "none", padding: 0, color: PALETTE.accent, fontSize: 11.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
                        >
                          Vender tudo
                        </button>
                      </>
                    ) : (
                      <span style={{ color: PALETTE.crimsonText }}>Sem cotas desse ativo nessa data</span>
                    )}
                  </div>
                )}
              </div>
            )}
            {!isRendaFixa && !venda && (
              <div>
                <label style={label} htmlFor="entry-reinvestido">Está Reinvestido?</label>
                <select id="entry-reinvestido" style={input} value={form.estaReinvestido || "Não"} onChange={set("estaReinvestido")}>
                  <option value="Não">Não</option>
                  <option value="Sim">Sim</option>
                </select>
              </div>
            )}

            {!venda && (
              <div>
                <label style={label} htmlFor="entry-valor-investido">Valor Investido</label>
                <div style={moneyInputWrap}>
                  <span style={moneyPrefix}>R$</span>
                  <input
                    id="entry-valor-investido"
                    type="text"
                    readOnly
                    style={readonlyMoneyStyle(valorInvestidoExibido)}
                    value={fmtValor(valorInvestidoExibido)}
                  />
                </div>
              </div>
            )}

            {vendaDeCotas && (
              <>
                <div>
                  <label style={label} htmlFor="entry-valor-venda">Valor da venda</label>
                  <div style={moneyInputWrap}>
                    <span style={moneyPrefix}>R$</span>
                    <input id="entry-valor-venda" type="text" readOnly style={readonlyMoneyStyle(valorDaVenda)} value={fmtValor(valorDaVenda)} />
                  </div>
                </div>
                <div>
                  <label style={label} htmlFor="entry-resultado">Lucro / prejuízo</label>
                  <div style={moneyInputWrap}>
                    <span style={moneyPrefix}>R$</span>
                    <input
                      id="entry-resultado"
                      type="text"
                      readOnly
                      style={readonlyMoneyStyle(resultado, !temPosicao || !qtdVenda ? PALETTE.textMuted : resultado >= 0 ? PALETTE.emerald : PALETTE.crimsonText)}
                      value={temPosicao && qtdVenda && !vendeMaisQueTem ? `${resultado > 0 ? "+" : ""}${fmtValor(resultado)}` : "—"}
                    />
                  </div>
                  {temPosicao && <div style={hint}>Preço médio {formatBRL(precoMedio)}</div>}
                </div>
              </>
            )}

            {isTesouro && !venda && (
              <div>
                <label style={label} htmlFor="entry-rentabilidade">Rentabilidade</label>
                <input id="entry-rentabilidade" type="text" inputMode="decimal" style={input} value={form.rentabilidade} onChange={set("rentabilidade")} placeholder="0,00" />
              </div>
            )}
          </div>

          {venda && (
            <div style={{ ...hint, marginTop: 0, marginBottom: 14, lineHeight: 1.5 }}>
              A venda tira o ativo da carteira sem alterar o total investido. Se reinvestir esse dinheiro, na nova compra marque "Está Reinvestido?" = Sim.
            </div>
          )}
          {vendeMaisQueTem && temPosicao && (
            <div style={{ color: PALETTE.crimsonText, fontSize: 12, marginBottom: 12 }}>
              Você tem só {fmtQtd(posicao.qtd)} {posicao.qtd === 1 ? "cota" : "cotas"} de {form.nivel} nessa data.
            </div>
          )}
          {error && <div style={{ color: PALETTE.crimsonText, fontSize: 12, marginBottom: 12 }}>{error}</div>}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={onCancel}
              style={{ background: "transparent", border: `1px solid ${PALETTE.line}`, color: PALETTE.textMuted, borderRadius: 6, padding: "8px 14px", fontSize: 13, cursor: "pointer", fontFamily: "'Hanken Grotesk', sans-serif" }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onSubmit}
              disabled={saving}
              style={{
                background: PALETTE.accent,
                color: PALETTE.onAccent,
                border: "none",
                borderRadius: 6,
                padding: "8px 16px",
                fontSize: 13,
                fontWeight: 600,
                cursor: saving ? "default" : "pointer",
                fontFamily: "'Hanken Grotesk', sans-serif",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Salvando..." : isEdit ? "Salvar alterações" : venda ? "Registrar venda" : "Adicionar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
