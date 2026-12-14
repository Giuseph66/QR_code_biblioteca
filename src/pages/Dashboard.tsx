import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { SessionDateFilter } from "@/components/SessionDateFilter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Calendar, DollarSign, Trash2, ArrowUpDown, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import { formatCurrency } from "@/utils/pixGenerator";
import { toast } from "@/hooks/use-toast";

interface SessionData {
  id: string;
  created_at: string;
  total_transactions: number;
  total_amount: number;
}

type SortOption = "date-desc" | "date-asc" | "transactions-desc" | "transactions-asc" | "amount-desc" | "amount-asc";

export default function Dashboard() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>("date-desc");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [pageSize, setPageSize] = useState(15);
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      setLoading(true);
      
      // Buscar todas as sessões
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("sessions")
        .select("id, created_at")
        .order("created_at", { ascending: false });

      if (sessionsError) throw sessionsError;

      // Para cada sessão, buscar as transações
      const sessionsWithData = await Promise.all(
        (sessionsData || []).map(async (session) => {
          const { data: transactions } = await supabase
            .from("pix_transactions")
            .select("amount")
            .eq("session_id", session.id);

          const totalAmount = transactions?.reduce(
            (sum, t) => sum + Number(t.amount),
            0
          ) || 0;

          return {
            id: session.id,
            created_at: session.created_at,
            total_transactions: transactions?.length || 0,
            total_amount: totalAmount,
          };
        })
      );

      setSessions(sessionsWithData);
    } catch (error) {
      console.error("Error loading sessions:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      // Deletar transações da sessão primeiro
      await supabase
        .from("pix_transactions")
        .delete()
        .eq("session_id", sessionId);

      // Deletar configurações PIX da sessão
      await supabase
        .from("pix_config")
        .delete()
        .eq("session_id", sessionId);

      // Deletar configurações de anúncios da sessão
      await supabase
        .from("ads_config")
        .delete()
        .eq("session_id", sessionId);

      // Deletar a sessão
      const { error } = await supabase
        .from("sessions")
        .delete()
        .eq("id", sessionId);

      if (error) throw error;

      // Remover da lista local
      setSessions(prev => prev.filter(s => s.id !== sessionId));

      toast({
        title: "Sessão excluída",
        description: "A sessão e todos os seus dados foram removidos.",
      });
    } catch (error) {
      console.error("Error deleting session:", error);
      toast({
        title: "Erro",
        description: "Erro ao excluir sessão.",
        variant: "destructive",
      });
    }
  };

  const filteredSessions = sessions.filter((session) => {
    const sessionDate = new Date(session.created_at);
    if (startDate && sessionDate < new Date(`${startDate}T00:00:00`)) return false;
    if (endDate && sessionDate > new Date(`${endDate}T23:59:59.999`)) return false;
    return true;
  });

  const sortedSessions = [...filteredSessions].sort((a, b) => {
    switch (sortBy) {
      case "date-desc":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case "date-asc":
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case "transactions-desc":
        return b.total_transactions - a.total_transactions;
      case "transactions-asc":
        return a.total_transactions - b.total_transactions;
      case "amount-desc":
        return b.total_amount - a.total_amount;
      case "amount-asc":
        return a.total_amount - b.total_amount;
      default:
        return 0;
    }
  });
  const totalPages = Math.max(1, Math.ceil(sortedSessions.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleSessions = sortedSessions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [startDate, endDate, pageSize, sortBy]);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col">
          <header className="border-b bg-card/50 px-4 py-3 md:px-8">
            <div className="flex w-full items-center gap-2.5">
              <SidebarTrigger className="h-11 w-11 md:hidden" />
              <Button variant="ghost" size="icon" aria-label="Voltar ao início" onClick={() => navigate("/")}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-bold tracking-tight md:text-2xl">Painel de sessões</h1>
                <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">Acompanhe sessões, movimentações e valores recebidos.</p>
              </div>
              {!loading && <div className="hidden rounded-lg border bg-background px-3 py-1.5 text-right sm:block">
                <p className="text-lg font-semibold leading-none">{sessions.length}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">sessões iniciadas</p>
              </div>}
            </div>
          </header>

          <main className="w-full flex-1 p-4 md:p-8">
            <div className="w-full space-y-6">
              {!loading && sessions.length > 0 && (
                <Card className="p-4 md:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Refinar resultados</p>
                      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                        <div className="w-full min-w-0 space-y-1.5 sm:w-[220px]">
                          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <ArrowUpDown className="h-3.5 w-3.5" /> Ordenar sessões
                          </label>
                          <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="date-desc"><span>Data (mais recente)</span></SelectItem>
                              <SelectItem value="date-asc"><span>Data (mais antiga)</span></SelectItem>
                              <SelectItem value="transactions-desc"><span>Quantidade (maior)</span></SelectItem>
                              <SelectItem value="transactions-asc"><span>Quantidade (menor)</span></SelectItem>
                              <SelectItem value="amount-desc"><span>Valor (maior)</span></SelectItem>
                              <SelectItem value="amount-asc"><span>Valor (menor)</span></SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="w-full min-w-0 space-y-1.5 sm:w-auto sm:min-w-[220px]">
                          <span className="block text-xs font-medium text-muted-foreground">Filtrar por período</span>
                          <SessionDateFilter startDate={startDate} endDate={endDate} onChange={(start, end) => { setStartDate(start); setEndDate(end); }} />
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{sortedSessions.length} {sortedSessions.length === 1 ? "resultado" : "resultados"}</p>
                  </div>
                </Card>
              )}

              {loading ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground"><span>Carregando sessões...</span></p>
                </Card>
              ) : sessions.length === 0 ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">
                    <span>Nenhuma sessão encontrada</span>
                  </p>
                </Card>
              ) : (
                <>
                {sortedSessions.length === 0 ? (
                  <Card className="p-8 text-center"><p className="text-muted-foreground">Nenhuma sessão encontrada neste período</p></Card>
                ) : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {visibleSessions.map((session) => (
                    <Card
                      key={session.id}
                      className="p-6 space-y-4 hover:shadow-lg transition-shadow cursor-pointer group relative"
                      onClick={() => navigate(`/session/${session.id}?mode=pc`)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-2xl font-bold text-primary">
                          {session.id}
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle><span>Excluir sessão?</span></AlertDialogTitle>
                              <AlertDialogDescription>
                                <span>Tem certeza que deseja excluir a sessão <strong>{session.id}</strong>?</span>
                                <span>Todas as transações e configurações desta sessão serão permanentemente removidas.</span>
                                <span>Esta ação não pode ser desfeita.</span>
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel><span>Cancelar</span></AlertDialogCancel>
                              <AlertDialogAction
                                onClick={(e) => handleDeleteSession(session.id, e)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                <span>Excluir</span>
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          {formatDate(session.created_at)}
                        </div>
                        
                        <div className="flex items-center justify-between pt-2 border-t">
                          <span className="text-sm text-muted-foreground">
                            <span>PIX Confirmados</span>
                          </span>
                          <span className="text-lg font-semibold text-secondary">
                            {session.total_transactions}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between pt-2 border-t">
                          <span className="text-sm text-muted-foreground flex items-center gap-1">
                            <DollarSign className="h-4 w-4" />
                            <span>Total Recebido</span>
                          </span>
                          <span className="text-lg font-bold text-primary">
                            {formatCurrency(session.total_amount)}
                          </span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>}
                {sortedSessions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <span className="text-sm text-muted-foreground">{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedSessions.length)} de {sortedSessions.length}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-muted-foreground">Por página</span>
                      <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
                        <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                        <SelectContent>{[15, 30, 50, 100, 150, 200].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button variant="outline" size="icon" aria-label="Primeira página" disabled={currentPage === 1} onClick={() => setPage(1)}><ChevronsLeft className="h-4 w-4" /></Button>
                      <Button variant="outline" size="icon" aria-label="Página anterior" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                      <label className="flex items-center gap-1 text-sm">Página
                        <input aria-label="Número da página" type="number" min={1} max={totalPages} value={currentPage} onChange={(event) => setPage(Math.min(totalPages, Math.max(1, Number(event.target.value) || 1)))} className="h-9 w-16 rounded-md border bg-background px-2 text-center" />
                        / {totalPages}
                      </label>
                      <Button variant="outline" size="icon" aria-label="Próxima página" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight className="h-4 w-4" /></Button>
                      <Button variant="outline" size="icon" aria-label="Última página" disabled={currentPage === totalPages} onClick={() => setPage(totalPages)}><ChevronsRight className="h-4 w-4" /></Button>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
