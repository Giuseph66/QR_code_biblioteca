import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileSpreadsheet, Receipt, Users, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/AppSidebar";
import { SessionDateFilter } from "@/components/SessionDateFilter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/utils/pixGenerator";

interface SessionRecord {
  id: string;
  created_at: string;
}

interface PixRecord {
  id: string;
  session_id: string;
  amount: number;
  description: string | null;
  created_at: string;
}

interface SessionReport {
  id: string;
  created_at: string;
  total_transactions: number;
  total_amount: number;
}

type ReportType = "sessions" | "transactions";
const PAGE_SIZE_OPTIONS = [15, 30, 50, 100];
const QUERY_PAGE_SIZE = 1000;

function formatDate(dateString: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(dateString));
}

function escapeCsvCell(value: string | number) {
  let text = String(value);
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const content = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Reports() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [transactions, setTransactions] = useState<PixRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reportType, setReportType] = useState<ReportType>("sessions");
  const [pageSize, setPageSize] = useState(15);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const loadSessions = async () => {
      const rows: SessionRecord[] = [];
      for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
        const { data, error } = await supabase
          .from("sessions")
          .select("id, created_at")
          .order("created_at", { ascending: false })
          .range(offset, offset + QUERY_PAGE_SIZE - 1);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < QUERY_PAGE_SIZE) break;
      }
      return rows;
    };

    const loadTransactions = async () => {
      const rows: PixRecord[] = [];
      for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
        const { data, error } = await supabase
          .from("pix_transactions")
          .select("id, session_id, amount, description, created_at")
          .order("created_at", { ascending: false })
          .range(offset, offset + QUERY_PAGE_SIZE - 1);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < QUERY_PAGE_SIZE) break;
      }
      return rows;
    };

    const loadReports = async () => {
      setLoading(true);
      try {
        const [sessionRows, transactionRows] = await Promise.all([loadSessions(), loadTransactions()]);
        setSessions(sessionRows);
        setTransactions(transactionRows);
      } catch (error) {
        console.error("Error loading reports:", error);
        toast({ title: "Erro ao carregar relatórios", description: "Não foi possível buscar os dados. Tente novamente.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };

    loadReports();
  }, [toast]);

  const report = useMemo(() => {
    const from = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const to = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
    const inPeriod = (date: string) => {
      const value = new Date(date);
      return (!from || value >= from) && (!to || value <= to);
    };
    const periodTransactions = transactions.filter((transaction) => inPeriod(transaction.created_at));
    const startedSessions = sessions.filter((session) => inPeriod(session.created_at));
    const sessionMap = new Map(sessions.map((session) => [session.id, session]));
    const totalsBySession = new Map<string, { count: number; amount: number }>();
    periodTransactions.forEach((transaction) => {
      const current = totalsBySession.get(transaction.session_id) || { count: 0, amount: 0 };
      current.count += 1;
      current.amount += Number(transaction.amount || 0);
      totalsBySession.set(transaction.session_id, current);
    });
    const relevantSessionIds = new Set([
      ...startedSessions.map((session) => session.id),
      ...periodTransactions.map((transaction) => transaction.session_id),
    ]);
    const sessionRows: SessionReport[] = Array.from(relevantSessionIds, (id) => {
      const session = sessionMap.get(id);
      const totals = totalsBySession.get(id) || { count: 0, amount: 0 };
      return {
        id,
        created_at: session?.created_at || "",
        total_transactions: totals.count,
        total_amount: totals.amount,
      };
    }).sort((a, b) => (b.created_at ? new Date(b.created_at).getTime() : 0) - (a.created_at ? new Date(a.created_at).getTime() : 0));

    return {
      periodTransactions,
      startedSessions,
      sessionRows,
      amount: periodTransactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0),
    };
  }, [sessions, transactions, startDate, endDate]);

  const activeRows = reportType === "sessions" ? report.sessionRows : report.periodTransactions;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = activeRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [startDate, endDate, reportType, pageSize]);

  const periodForFilename = startDate && endDate ? `${startDate}_${endDate}` : startDate || endDate || "todo-periodo";

  const exportReport = () => {
    if (reportType === "sessions") {
      downloadCsv(
        `relatorio-sessoes_${periodForFilename}.csv`,
        ["Sessão", "Iniciada em", "PIX no período", "Recebido no período (R$)"],
        report.sessionRows.map((row) => [row.id, row.created_at ? formatDate(row.created_at) : "Não localizada", row.total_transactions, row.total_amount.toFixed(2).replace(".", ",")]),
      );
      return;
    }

    downloadCsv(
      `relatorio-pix_${periodForFilename}.csv`,
      ["Transação", "Sessão", "Data", "Descrição", "Valor (R$)"],
      report.periodTransactions.map((row) => [row.id, row.session_id, formatDate(row.created_at), row.description || "", Number(row.amount).toFixed(2).replace(".", ",")]),
    );
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b bg-card/50 px-4 py-3 md:px-8">
            <div className="flex items-center gap-2.5">
              <SidebarTrigger className="h-11 w-11 md:hidden" />
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-bold tracking-tight md:text-2xl">Relatórios</h1>
                <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">Visão geral de sessões e pagamentos confirmados.</p>
              </div>
              <Button variant="outline" className="hidden sm:inline-flex" onClick={() => navigate("/dashboard")}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Painel
              </Button>
            </div>
          </header>

          <main className="w-full flex-1 space-y-5 p-4 md:p-8">
            <Card className="p-4 md:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full min-w-0 space-y-1.5 sm:w-auto sm:min-w-[240px]">
                  <span className="block text-xs font-medium text-muted-foreground">Período do relatório</span>
                  <SessionDateFilter startDate={startDate} endDate={endDate} onChange={(start, end) => { setStartDate(start); setEndDate(end); }} />
                </div>
                <p className="text-sm text-muted-foreground">{loading ? "Atualizando dados…" : `${report.periodTransactions.length} PIX no período`}</p>
              </div>
            </Card>

            <section aria-label="Resumo do período" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Card className="flex items-center gap-4 p-4">
                <span className="rounded-lg bg-primary/10 p-3 text-primary"><Users className="h-5 w-5" /></span>
                <div><p className="text-sm text-muted-foreground">Sessões iniciadas</p><p className="text-2xl font-semibold">{report.startedSessions.length}</p></div>
              </Card>
              <Card className="flex items-center gap-4 p-4">
                <span className="rounded-lg bg-secondary/15 p-3 text-secondary"><Receipt className="h-5 w-5" /></span>
                <div><p className="text-sm text-muted-foreground">PIX confirmados</p><p className="text-2xl font-semibold">{report.periodTransactions.length}</p></div>
              </Card>
              <Card className="flex items-center gap-4 p-4">
                <span className="rounded-lg bg-primary/10 p-3 text-primary"><Wallet className="h-5 w-5" /></span>
                <div><p className="text-sm text-muted-foreground">Total recebido</p><p className="text-2xl font-semibold">{formatCurrency(report.amount)}</p></div>
              </Card>
              <Card className="flex items-center gap-4 p-4">
                <span className="rounded-lg bg-muted p-3 text-muted-foreground"><FileSpreadsheet className="h-5 w-5" /></span>
                <div><p className="text-sm text-muted-foreground">Valor médio por PIX</p><p className="text-2xl font-semibold">{formatCurrency(report.periodTransactions.length ? report.amount / report.periodTransactions.length : 0)}</p></div>
              </Card>
            </section>

            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
                <div>
                  <h2 className="font-semibold">Dados do relatório</h2>
                  <p className="text-sm text-muted-foreground">Exporte todos os registros do período selecionado.</p>
                </div>
                <Button onClick={exportReport} disabled={loading || activeRows.length === 0} className="w-full sm:w-auto">
                  <Download className="mr-2 h-4 w-4" /> Exportar CSV
                </Button>
              </div>

              <Tabs value={reportType} onValueChange={(value) => setReportType(value as ReportType)}>
                <div className="overflow-x-auto px-4 pt-4 md:px-5">
                  <TabsList className="grid w-full grid-cols-2 sm:w-auto">
                    <TabsTrigger value="sessions">Por sessão</TabsTrigger>
                    <TabsTrigger value="transactions">Por PIX</TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="sessions" className="mt-0 p-4 md:p-5">
                  {loading ? <p className="py-10 text-center text-sm text-muted-foreground">Carregando sessões…</p> : report.sessionRows.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma sessão encontrada neste período.</p> : (
                      <Table>
                        <TableHeader><TableRow><TableHead>Sessão</TableHead><TableHead>Iniciada em</TableHead><TableHead className="text-right">PIX no período</TableHead><TableHead className="text-right">Recebido no período</TableHead></TableRow></TableHeader>
                        <TableBody>{(visibleRows as SessionReport[]).map((row) => <TableRow key={row.id}><TableCell className="font-medium">{row.id}</TableCell><TableCell>{row.created_at ? formatDate(row.created_at) : "Não localizada"}</TableCell><TableCell className="text-right">{row.total_transactions}</TableCell><TableCell className="text-right font-medium">{formatCurrency(row.total_amount)}</TableCell></TableRow>)}</TableBody>
                      </Table>
                  )}
                </TabsContent>

                <TabsContent value="transactions" className="mt-0 p-4 md:p-5">
                  {loading ? <p className="py-10 text-center text-sm text-muted-foreground">Carregando pagamentos…</p> : report.periodTransactions.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">Nenhum PIX confirmado neste período.</p> : (
                    <Table>
                      <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Sessão</TableHead><TableHead>Descrição</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
                      <TableBody>{(visibleRows as PixRecord[]).map((row) => <TableRow key={row.id}><TableCell className="whitespace-nowrap">{formatDate(row.created_at)}</TableCell><TableCell className="font-medium">{row.session_id}</TableCell><TableCell className="max-w-[240px] truncate">{row.description || "—"}</TableCell><TableCell className="whitespace-nowrap text-right font-medium">{formatCurrency(Number(row.amount))}</TableCell></TableRow>)}</TableBody>
                    </Table>
                  )}
                </TabsContent>
              </Tabs>

              {!loading && activeRows.length > 0 && (
                <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                  <p className="text-sm text-muted-foreground">{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, activeRows.length)} de {activeRows.length}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">Por página</span>
                    <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
                      <SelectTrigger className="w-[84px]"><SelectValue /></SelectTrigger>
                      <SelectContent>{PAGE_SIZE_OPTIONS.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button>
                    <span className="text-sm text-muted-foreground">{currentPage} / {totalPages}</span>
                    <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Próxima</Button>
                  </div>
                </div>
              )}
            </Card>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
