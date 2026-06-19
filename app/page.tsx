import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import Form from "next/form";
import Link from "next/link";
import AtualizarEntregas from "./atualizar-entregas";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

type Entrega = {
  id: string;
  endereco: string;
  data_entrega: string;
  periodo: string;
  status: string;
  venda: {
    cliente_nome: string;
    cliente_telefone: string;
    total: number;
    itens: VendaItem[];
  } | null;
};

type VendaItem = {
  produto_nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
};

type ClienteResumo = {
  cliente_telefone: string;
  cliente_nome: string;
  total_gasto: number;
};

type VendaResumo = {
  cliente_telefone: string | null;
  cliente_nome: string | null;
  total: number | null;
};

type HomePageProps = {
  searchParams: Promise<{
    cliente?: string | string[];
    produto?: string | string[];
  }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const buscaCliente = obterParametro(params.cliente);
  const buscaProduto = obterParametro(params.produto);

  const { data: entregasBase, error: entregasError } = await supabase
    .from("entregas")
    .select("id, venda_id, endereco, data_entrega, periodo, status")
    .order("data_entrega", { ascending: true });

  if (entregasError) {
    console.error("Erro ao carregar entregas:", entregasError);
  }

  const vendaIds = Array.from(
    new Set(
      (entregasBase || [])
        .map((entrega) => entrega.venda_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const [{ data: vendasEntregas }, { data: itensEntregas }] =
    vendaIds.length > 0
      ? await Promise.all([
          supabase
            .from("vendas")
            .select("id, cliente_nome, cliente_telefone, total")
            .in("id", vendaIds),
          supabase
            .from("venda_itens")
            .select(
              "venda_id, produto_nome, quantidade, preco_unitario, subtotal",
            )
            .in("venda_id", vendaIds),
        ])
      : [{ data: [] }, { data: [] }];

  const vendasPorId = new Map(
    (vendasEntregas || []).map((venda) => [venda.id, venda]),
  );

  const itensPorVenda = new Map<string, VendaItem[]>();

  for (const item of itensEntregas || []) {
    const itens = itensPorVenda.get(item.venda_id) || [];
    itens.push({
      produto_nome: item.produto_nome,
      quantidade: Number(item.quantidade || 0),
      preco_unitario: Number(item.preco_unitario || 0),
      subtotal: Number(item.subtotal || 0),
    });
    itensPorVenda.set(item.venda_id, itens);
  }

  const entregas: Entrega[] = (entregasBase || []).map((entrega) => {
    const venda = entrega.venda_id
      ? vendasPorId.get(entrega.venda_id)
      : undefined;

    return {
      id: entrega.id,
      endereco: entrega.endereco,
      data_entrega: entrega.data_entrega,
      periodo: entrega.periodo,
      status: entrega.status,
      venda: venda
        ? {
            cliente_nome: venda.cliente_nome,
            cliente_telefone: venda.cliente_telefone,
            total: Number(venda.total || 0),
            itens: itensPorVenda.get(venda.id) || [],
          }
        : null,
    };
  });

  let clientesQuery = supabase
    .from("clientes")
    .select("id, nome, telefone, endereco, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (buscaCliente) {
    const termo = prepararTermoBusca(buscaCliente);
    clientesQuery = clientesQuery.or(
      `nome.ilike.%${termo}%,telefone.ilike.%${termo}%,endereco.ilike.%${termo}%`,
    );
  }

  const { data: clientes } = await clientesQuery;

  let produtosQuery = supabase
    .from("produtos")
    .select("id, nome, preco, unidade, ativo, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (buscaProduto) {
    const termo = prepararTermoBusca(buscaProduto);
    produtosQuery = produtosQuery.or(
      `nome.ilike.%${termo}%,unidade.ilike.%${termo}%`,
    );
  }

  const { data: produtos } = await produtosQuery;

  const { data: vendas } = await supabase
    .from("vendas")
    .select("cliente_nome, cliente_telefone, total");

  const clientesResumo = gerarResumoClientes(vendas || []);

  async function excluirEntrega(formData: FormData) {
    "use server";

    const id = String(formData.get("id"));

    await supabase.from("entregas").delete().eq("id", id);

    revalidatePath("/");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-3xl font-bold">Depósito — Resumo Geral</h1>
          <p className="text-slate-400 mt-1">
            Painel simples para acompanhar entregas, clientes e produtos.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <AtualizarEntregas />

          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Próximas entregas</h2>
              <p className="text-sm text-slate-400">
                Entregas cadastradas pelo bot
              </p>
            </div>
          </div>

          <div className="grid gap-4">
            {entregas.length ? (
              entregas.map((entrega) => (
                <div
                  key={entrega.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <div className="font-semibold text-lg">
                      {formatarData(entrega.data_entrega)} — {entrega.periodo}
                    </div>

                    <div className="text-slate-300 mt-1">
                      Cliente:{" "}
                      {entrega.venda?.cliente_nome || "Não informado"}
                    </div>

                    <div className="text-slate-400 text-sm">
                      Telefone: {entrega.venda?.cliente_telefone || "-"}
                    </div>

                    <div className="text-slate-400 text-sm">
                      Endereço: {entrega.endereco}
                    </div>

                    <div className="text-slate-400 text-sm">
                      Venda: {formatarDinheiro(entrega.venda?.total || 0)}
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-medium text-slate-300">
                        Produtos para entrega
                      </div>

                      {entrega.venda?.itens.length ? (
                        <ul className="mt-1 space-y-1 text-sm text-slate-400">
                          {entrega.venda.itens.map((item, index) => (
                            <li
                              key={`${item.produto_nome}-${index}`}
                              className="flex flex-wrap gap-x-2"
                            >
                              <span>
                                {formatarQuantidade(item.quantidade)}x{" "}
                                {item.produto_nome}
                              </span>
                              <span>
                                × {formatarDinheiro(item.preco_unitario)} ={" "}
                                {formatarDinheiro(item.subtotal)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-sm text-slate-500">
                          Nenhum produto informado.
                        </p>
                      )}
                    </div>

                    <span className="inline-block mt-2 rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-300">
                      {entrega.status}
                    </span>
                  </div>

                  <form action={excluirEntrega}>
                    <input type="hidden" name="id" value={entrega.id} />
                    <button
                      type="submit"
                      className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
                    >
                      Excluir entrega
                    </button>
                  </form>
                </div>
              ))
            ) : (
              <p className="text-slate-400">Nenhuma entrega cadastrada.</p>
            )}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="text-xl font-semibold">Clientes</h2>
            <p className="text-sm text-slate-400 mb-4">
              Total gasto por cliente
            </p>

            <Form action="" className="mb-4 flex gap-2">
              {buscaProduto && (
                <input type="hidden" name="produto" value={buscaProduto} />
              )}
              <input
                type="search"
                name="cliente"
                defaultValue={buscaCliente}
                placeholder="Buscar cliente..."
                aria-label="Buscar clientes"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
              >
                Buscar
              </button>
              {buscaCliente && (
                <Link
                  href={
                    buscaProduto
                      ? `/?produto=${encodeURIComponent(buscaProduto)}`
                      : "/"
                  }
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Limpar
                </Link>
              )}
            </Form>

            <div className="space-y-3">
              {clientes?.length ? (
                clientes.map((cliente) => {
                  const resumo = clientesResumo.find(
                    (item) => item.cliente_telefone === cliente.telefone,
                  );

                  return (
                    <div
                      key={cliente.id}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                    >
                      <div className="font-semibold">{cliente.nome}</div>

                      <div className="text-sm text-slate-400">
                        {cliente.telefone}
                      </div>

                      <div className="text-sm text-slate-400">
                        {cliente.endereco || "Sem endereço"}
                      </div>

                      <div className="mt-2 font-medium text-emerald-400">
                        Total gasto:{" "}
                        {formatarDinheiro(resumo?.total_gasto || 0)}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-slate-400">Nenhum cliente cadastrado.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="text-xl font-semibold">Produtos</h2>
            <p className="text-sm text-slate-400 mb-4">
              Produtos cadastrados pelo bot
            </p>

            <Form action="" className="mb-4 flex gap-2">
              {buscaCliente && (
                <input type="hidden" name="cliente" value={buscaCliente} />
              )}
              <input
                type="search"
                name="produto"
                defaultValue={buscaProduto}
                placeholder="Buscar produto..."
                aria-label="Buscar produtos"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
              >
                Buscar
              </button>
              {buscaProduto && (
                <Link
                  href={
                    buscaCliente
                      ? `/?cliente=${encodeURIComponent(buscaCliente)}`
                      : "/"
                  }
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Limpar
                </Link>
              )}
            </Form>

            <div className="space-y-3">
              {produtos?.length ? (
                produtos.map((produto) => (
                  <div
                    key={produto.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold">{produto.nome}</div>

                      <div className="text-sm text-slate-400">
                        Unidade: {produto.unidade}
                      </div>

                      <div className="text-sm text-slate-400">
                        Status: {produto.ativo ? "Ativo" : "Inativo"}
                      </div>
                    </div>

                    <div className="font-semibold text-emerald-400">
                      {formatarDinheiro(produto.preco)}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-slate-400">Nenhum produto cadastrado.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function gerarResumoClientes(vendas: VendaResumo[]): ClienteResumo[] {
  const mapa = new Map<string, ClienteResumo>();

  for (const venda of vendas) {
    const telefone = venda.cliente_telefone;

    if (!telefone) continue;

    if (!mapa.has(telefone)) {
      mapa.set(telefone, {
        cliente_telefone: telefone,
        cliente_nome: venda.cliente_nome || "Não informado",
        total_gasto: 0,
      });
    }

    mapa.get(telefone)!.total_gasto += Number(venda.total || 0);
  }

  return Array.from(mapa.values());
}

function formatarDinheiro(valor: number) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarQuantidade(valor: number) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

function formatarData(data: string) {
  const date = new Date(`${data}T00:00:00`);

  return date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function obterParametro(valor: string | string[] | undefined) {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() || "";
}

function prepararTermoBusca(valor: string) {
  return valor.replace(/[(),"%_*]/g, " ").replace(/\s+/g, " ").trim();
}
