"use client";

import { useState } from "react";
import { Check, ChevronDown, Info, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function ModelSelector({ models = [], selectedModelId, onModelSelect, className }) {
  const [open, setOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedForDetails, setSelectedForDetails] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const selectedModel = models.find((model) => model.id === selectedModelId);
  const filteredModels = models.filter((model) =>
    [model.id, model.name, model.description].some((value) =>
      value?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" role="combobox" aria-expanded={open}
            className={cn("h-8 justify-between gap-2 px-2 text-xs hover:bg-accent", className)}>
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{selectedModel?.name || "Select model"}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-96 p-0" align="start">
          <div className="p-3 border-b relative">
            <Search className="absolute left-5 top-5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search OpenAI models..." value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)} className="h-9 pl-9" />
          </div>
          <ScrollArea className="h-[400px]">
            <div className="p-2">
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Available Models ({filteredModels.length})
              </div>
              {filteredModels.length === 0 && (
                <p className="px-2 py-8 text-center text-sm text-muted-foreground">No models found.</p>
              )}
              {filteredModels.map((model) => (
                <div key={model.id} className={cn("flex items-center gap-2 rounded-md p-2 hover:bg-accent", selectedModelId === model.id && "bg-accent")}>
                  <button type="button" className="flex flex-1 min-w-0 items-center gap-2 text-left"
                    onClick={() => { onModelSelect(model.id); setOpen(false); setSearchQuery(""); }}>
                    <Check className={cn("h-4 w-4 shrink-0", selectedModelId === model.id ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{model.name}</span>
                      <span className="block text-xs text-muted-foreground">{model.description}</span>
                    </span>
                  </button>
                  <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0"
                    onClick={() => { setSelectedForDetails(model); setDetailsOpen(true); }}>
                    <Info className="h-3.5 w-3.5" />
                    <span className="sr-only">View details</span>
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedForDetails?.name}</DialogTitle>
            <DialogDescription>{selectedForDetails?.description}</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Provider: OpenAI. Usage is billed to your OpenAI API account.</p>
          <code className="text-xs bg-muted p-2 rounded break-all">{selectedForDetails?.id}</code>
        </DialogContent>
      </Dialog>
    </>
  );
}
