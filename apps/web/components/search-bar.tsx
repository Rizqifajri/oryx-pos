"use client"

import { useState } from "react"
import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface SearchBarProps {
  /** The search in effect. */
  value: string
  /** Called on Enter or the Search button only, never per keystroke. */
  onSearch: (value: string) => void
  placeholder?: string
  id?: string
  className?: string
}

/** Type, then confirm with Enter or Search. Submitting an empty box clears the search. */
export function SearchBar({ value, onSearch, placeholder = "Search…", id, className }: SearchBarProps) {
  const [draft, setDraft] = useState(value)
  // Follow the applied value when the page resets it (e.g. a cleared filter).
  const [applied, setApplied] = useState(value)
  if (value !== applied) {
    setApplied(value)
    setDraft(value)
  }

  return (
    <form
      role="search"
      className={cn("w-full sm:w-auto", className)}
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(draft.trim())
      }}
    >
      <ButtonGroup className="w-full">
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 sm:w-56"
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit" variant="outline">
          <Search />
          Search
        </Button>
      </ButtonGroup>
    </form>
  )
}
