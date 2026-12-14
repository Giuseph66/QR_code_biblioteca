import { useState } from "react";
import { format, parseISO, startOfDay, endOfDay, subDays, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, ChevronDown, RotateCcw } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface SessionDateFilterProps {
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
}

const toDateInput = (date: Date) => format(date, "yyyy-MM-dd");

export function SessionDateFilter({ startDate, endDate, onChange }: SessionDateFilterProps) {
  const [open, setOpen] = useState(false);
  const selectedRange: DateRange | undefined = startDate
    ? { from: parseISO(startDate), to: endDate ? parseISO(endDate) : undefined }
    : undefined;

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
            <p className="px-2 pt-2 text-sm font-medium">Escolha um intervalo</p>
            <p className="px-2 text-xs text-muted-foreground">Selecione a data inicial e a final.</p>
            <Calendar
              mode="range"
              captionLayout="dropdown-buttons"
              fromYear={1900}
              toYear={new Date().getFullYear()}
              selected={selectedRange}
              onSelect={(range) => onChange(range?.from ? toDateInput(range.from) : "", range?.to ? toDateInput(range.to) : "")}
              numberOfMonths={1}
              defaultMonth={selectedRange?.from}
              disabled={{ after: endOfDay(new Date()) }}
              initialFocus
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
