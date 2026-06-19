"use client";

import { useEffect, useState } from "react";

function formatarPreco(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarDataHora(data) {
  if (!data) return "-";

  return new Date(data).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatarDataEntrega(data, horario) {
  if (!data && !horario) return "-";
  if (!data) return horario;

  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}${horario ? ` - ${horario}` : ""}`;
}

export default function EntregasDashboard() {
  const [entregas, setEntregas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  async function carregarEntregas() {
    const response = await fetch("/api/entregas", { cache: "no-store" });
    const data = await response.json();

    if (Array.isArray(data)) setEntregas(data);
    setLoading(false);
  }

  async function excluirEntrega(id) {
    const confirmou = confirm("Deseja excluir este agendamento?");
    if (!confirmou) return;

    await fetch(`/api/entregas?id=${id}`, { method: "DELETE" });
    await carregarEntregas();
  }

  useEffect(() => {
    carregarEntregas();
    const interval = setInterval(carregarEntregas, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white">
            🏠
          </div>

          <div>
            <p className="text-sm font-medium text-slate-500">
              Painel de entregas
            </p>
            <h1 className="text-3xl font-bold">Depósito ConstruMais</h1>
          </div>
        </header>

        <section className="mb-5">
          <h2 className="text-2xl font-bold">Próximas entregas</h2>
          <p className="mt-1 text-slate-500">
            Atualização automática a cada 10 segundos.
          </p>
        </section>

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            Carregando entregas...
          </div>
        )}

        {!loading && entregas.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">
            Nenhuma entrega agendada ainda.
          </div>
        )}

        <div className="grid gap-4">
          {entregas.map((entrega) => {
            const pedido = entrega.pedidos;
            const cliente = pedido?.clientes;

            const nomeCliente =
              pedido?.cliente_nome || cliente?.nome || "Cliente sem nome";

            const telefoneCliente =
              pedido?.cliente_telefone || cliente?.telefone || "-";

            const aberto = expandedId === entrega.id;

            return (
              <div
                key={entrega.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Entrega
                    </p>
                    <h3 className="text-xl font-bold">
                      {formatarDataEntrega(
                        entrega.data_entrega,
                        entrega.horario,
                      )}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-700">
                      {entrega.status}
                    </span>

                    <button
                      onClick={() => excluirEntrega(entrega.id)}
                      className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
                    >
                      Excluir
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-medium text-slate-500">
                      Cliente
                    </p>

                    <p className="mt-2 text-lg font-bold">{nomeCliente}</p>

                    <p className="mt-1 text-slate-600">{telefoneCliente}</p>

                    <p className="mt-1 text-slate-600">{entrega.endereco}</p>

                    <button
                      onClick={() => setExpandedId(aberto ? null : entrega.id)}
                      className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                      {aberto ? "Ver menos" : "Ver mais"}
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-medium text-slate-500">
                      Produtos
                    </p>

                    <div className="mt-2 rounded-lg bg-white p-3 text-sm text-slate-700">
                      <pre className="whitespace-pre-wrap font-sans">
                        {pedido?.observacao || "Nenhum produto informado"}
                      </pre>
                    </div>

                    <p className="mt-3 font-bold">
                      Total: {formatarPreco(pedido?.total)}
                    </p>

                    <button
                      onClick={() => setExpandedId(aberto ? null : entrega.id)}
                      className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                      {aberto ? "Ver menos" : "Ver mais"}
                    </button>
                  </div>
                </div>

                {aberto && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                    <p className="mb-2 text-sm font-medium text-slate-500">
                      Detalhes completos
                    </p>

                    <div className="grid gap-3 text-sm text-slate-700 md:grid-cols-2">
                      <p>
                        <strong>Cliente:</strong> {nomeCliente}
                      </p>
                      <p>
                        <strong>Telefone:</strong> {telefoneCliente}
                      </p>
                      <p>
                        <strong>Endereço:</strong> {entrega.endereco}
                      </p>
                      <p>
                        <strong>Criado em:</strong>{" "}
                        {formatarDataHora(entrega.created_at)}
                      </p>
                    </div>

                    <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-sm text-slate-700">
                      {pedido?.observacao || "-"}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
