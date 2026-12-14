import { useEffect, useState } from "react";
import { format, parseISO, startOfDay, endOfDay, subDays, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface SessionDateFilterProps {
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
}

const toDateInput = (date: Date) => format(date, "yyyy-MM-dd");
const YEAR_OPTIONS_START = 2000;
const monthOptions = Array.from({ length: 12 }, (_, month) => ({
  value: String(month),
  label: format(new Date(2024, month, 1), "LLLL", { locale: ptBR }),
}));

export function SessionDateFilter({ startDate, endDate, onChange }: SessionDateFilterProps) {
  const [open, setOpen] = useState(false);
  const selectedRange: DateRange | undefined = startDate
    ? { from: parseISO(startDate), to: endDate ? parseISO(endDate) : undefined }
    : undefined;
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(selectedRange?.from ?? new Date()));
  const [isChoosingMonthYear, setIsChoosingMonthYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(visibleMonth.getFullYear()));
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    setVisibleMonth(startOfMonth(startDate ? parseISO(startDate) : new Date()));
  }, [startDate]);

  useEffect(() => {
    setYearInput(String(visibleMonth.getFullYear()));
  }, [visibleMonth]);

  const applyPreset = (start: Date, end = new Date()) => {
    onChange(toDateInput(start), toDateInput(end));
    setOpen(false);
  };

  const label = startDate
    ? endDate
      ? `${format(parseISO(startDate), "dd MMM yyyy", { locale: ptBR })} – ${format(parseISO(endDate), "dd MMM yyyy", { locale: ptBR })}`
      : `A partir de ${format(parseISO(startDate), "dd MMM yyyy", { locale: ptBR })}`
    : "Todo o período";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 w-full justify-between gap-3 font-normal sm:w-auto sm:min-w-[220px]">
          <span className="flex min-w-0 items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] p-0 sm:w-auto">
        <div className="grid sm:grid-cols-[160px_1fr]">
          <div className="grid grid-cols-2 gap-1 border-b p-2 sm:flex sm:flex-col sm:border-b-0 sm:border-r">
            <p className="col-span-2 px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-1 sm:pt-2">Períodos rápidos</p>
            <Button variant="ghost" size="sm" className="h-9 justify-start whitespace-nowrap text-xs sm:text-sm" onClick={() => applyPreset(startOfDay(new Date()))}>Hoje</Button>
            <Button variant="ghost" size="sm" className="h-9 justify-start whitespace-nowrap text-xs sm:text-sm" onClick={() => applyPreset(subDays(startOfDay(new Date()), 6))}>Últimos 7 dias</Button>
            <Button variant="ghost" size="sm" className="h-9 justify-start whitespace-nowrap text-xs sm:text-sm" onClick={() => applyPreset(subDays(startOfDay(new Date()), 29))}>Últimos 30 dias</Button>
            <Button variant="ghost" size="sm" className="h-9 justify-start whitespace-nowrap text-xs sm:text-sm" onClick={() => applyPreset(startOfMonth(new Date()))}>Este mês</Button>
            <Button variant="ghost" size="sm" className="col-span-2 h-9 justify-start whitespace-nowrap text-xs sm:col-span-1 sm:text-sm" onClick={() => { onChange("", ""); setOpen(false); }}>
              <RotateCcw className="mr-2 h-3.5 w-3.5" /> Limpar período
            </Button>
          </div>
          <div className="p-2">
            <div className="flex items-center gap-1.5 px-1 pt-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Mês anterior"
                className="h-9 w-9 shrink-0"
                disabled={visibleMonth <= new Date(YEAR_OPTIONS_START, 0, 1)}
                onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-label="Selecionar mês e ano"
                aria-expanded={isChoosingMonthYear}
                aria-controls="session-date-month-year-picker"
                className="h-10 min-w-0 flex-1 justify-center gap-2 px-2 font-semibold capitalize"
                onClick={() => setIsChoosingMonthYear((choosing) => !choosing)}
              >
                {format(visibleMonth, "LLLL yyyy", { locale: ptBR })}
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isChoosingMonthYear ? "rotate-180" : ""}`} />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Próximo mês"
                className="h-9 w-9 shrink-0"
                disabled={visibleMonth >= startOfMonth(new Date())}
                onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            {isChoosingMonthYear ? (
              <div id="session-date-month-year-picker" className="space-y-3 px-2 pb-2 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">Escolha mês e ano</p>
                    <p className="text-xs text-muted-foreground">Digite o ano e toque no mês.</p>
                  </div>
                  <Input
                    aria-label="Ano do calendário"
                    type="number"
                    inputMode="numeric"
                    min={YEAR_OPTIONS_START}
                    max={currentYear}
                    value={yearInput}
                    onChange={(event) => {
                      const value = event.target.value;
                      setYearInput(value);
                      if (/^\d{4}$/.test(value)) {
                        const year = Number(value);
                        if (year >= YEAR_OPTIONS_START && year <= currentYear) {
                          setVisibleMonth((month) => new Date(year, month.getMonth(), 1));
                        }
                      }
                    }}
                    onBlur={() => {
                      const year = Number(yearInput);
                      if (!/^\d{4}$/.test(yearInput) || year < YEAR_OPTIONS_START || year > currentYear) {
                        setYearInput(String(visibleMonth.getFullYear()));
                      }
                    }}
                    className="h-11 w-24 text-center text-base font-semibold"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {monthOptions.map((month) => {
                    const isSelectedMonth = visibleMonth.getMonth() === Number(month.value);
                    return (
                      <Button
                        key={month.value}
                        type="button"
                        variant={isSelectedMonth ? "secondary" : "outline"}
                        aria-pressed={isSelectedMonth}
                        className="h-11 capitalize"
                        onClick={() => {
                          setVisibleMonth((current) => new Date(current.getFullYear(), Number(month.value), 1));
                          setIsChoosingMonthYear(false);
                        }}
                      >
                        {month.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <p className="px-2 pt-2 text-xs text-muted-foreground">Escolha o período no calendário.</p>
                <Calendar
                  mode="range"
                  month={visibleMonth}
                  onMonthChange={setVisibleMonth}
                  classNames={{ caption: "hidden" }}
                  selected={selectedRange}
                  onSelect={(range) => onChange(range?.from ? toDateInput(range.from) : "", range?.to ? toDateInput(range.to) : "")}
                  numberOfMonths={1}
                  disabled={{ after: endOfDay(new Date()) }}
                  initialFocus
                />
              </>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
