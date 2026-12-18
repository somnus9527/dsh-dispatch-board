/**
 * Arena-only form primitives. The board's game controls have their own dark
 * theatre look, so native selects and number spinners are replaced by one
 * consistent, keyboard-friendly set instead of mixing the browser widgets in.
 */
import * as React from 'react'

const { useEffect, useId, useMemo, useRef, useState } = React

export interface ArenaChoice {
  value: string
  label: string
  note?: string
  /** Extra words matched by the search box (defaults to label + note). */
  search?: string
  disabled?: boolean
}

export interface ArenaChoiceGroup {
  label: string
  options: ArenaChoice[]
}

interface ArenaSelectProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  groups?: ArenaChoiceGroup[]
  options?: ArenaChoice[]
  disabled?: boolean
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  /** Open above the trigger when the control sits near the bottom of its dialog. */
  placement?: 'down' | 'up'
  className?: string
  dataDb?: string
  title?: string
}

function CaretIcon({ open }: { open: boolean }) {
  return (
    <svg className={`db-arena-select-caret${open ? ' is-open' : ''}`} width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ArenaSelect({
  value, onChange, ariaLabel, groups, options, disabled = false, searchable = false,
  placeholder = '请选择', searchPlaceholder = '搜索…', placement = 'down', className = '', dataDb, title,
}: ArenaSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const id = useId().replace(/:/g, '')
  const menuId = `${id}-menu`

  const allGroups: ArenaChoiceGroup[] = useMemo(
    () => groups ?? (options === undefined ? [] : [{ label: '', options }]),
    [groups, options],
  )
  const allOptions = useMemo(() => allGroups.flatMap(group => group.options), [allGroups])
  const selected = allOptions.find(option => option.value === value)
  const normalizedQuery = query.trim().toLowerCase()
  const filteredGroups = useMemo(() => {
    if (normalizedQuery.length === 0) return allGroups
    return allGroups.map(group => ({
      ...group,
      options: group.options.filter(option =>
        `${option.label} ${option.note ?? ''} ${option.search ?? ''}`.toLowerCase().includes(normalizedQuery)),
    })).filter(group => group.options.length > 0)
  }, [allGroups, normalizedQuery])
  const filtered = useMemo(() => filteredGroups.flatMap(group => group.options), [filteredGroups])

  const openMenu = () => {
    if (disabled) return
    setQuery('')
    const selectedIndex = allOptions.findIndex(option => option.value === value)
    setActive(selectedIndex < 0 ? 0 : selectedIndex)
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (rootRef.current !== null && event.target instanceof Node && !rootRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  useEffect(() => {
    if (open && searchable) searchRef.current?.focus()
  }, [open, searchable])

  const choose = (option: ArenaChoice | undefined) => {
    if (option === undefined || option.disabled === true) return
    onChange(option.value)
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      setQuery('')
      triggerRef.current?.focus()
      return
    }
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        openMenu()
      }
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (filtered.length === 0) return
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setActive(previous => {
        // Skip disabled entries while wrapping around.
        for (let step = 1; step <= filtered.length; step += 1) {
          const next = (previous + delta * step + filtered.length) % filtered.length
          if (filtered[next]?.disabled !== true) return next
        }
        return previous
      })
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      if (filtered.length === 0) return
      event.preventDefault()
      setActive(event.key === 'Home' ? 0 : filtered.length - 1)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      choose(filtered[Math.min(Math.max(active, 0), Math.max(filtered.length - 1, 0))])
      return
    }
    if (event.key === 'Tab') setOpen(false)
  }

  // Filtering changes what an index means, so start from the first result.
  const onSearch = (next: string) => {
    setQuery(next)
    setActive(0)
  }

  const optionIndex = new Map<ArenaChoice, number>()
  filtered.forEach((option, index) => optionIndex.set(option, index))
  const safeActive = Math.min(Math.max(active, 0), Math.max(filtered.length - 1, 0))
  const activeOption = filtered[safeActive]
  const activeId = activeOption === undefined ? undefined : `${id}-opt-${optionIndex.get(activeOption) ?? 0}`

  useEffect(() => {
    if (!open || activeId === undefined) return
    document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, activeId])

  return (
    <div
      ref={rootRef}
      className={`db-arena-select${open ? ' is-open' : ''}${placement === 'up' ? ' is-up' : ''}${disabled ? ' is-disabled' : ''}${className.length > 0 ? ` ${className}` : ''}`}
      onKeyDown={onKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        className="db-arena-select-trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-activedescendant={open && !searchable ? activeId : undefined}
        disabled={disabled}
        data-db={dataDb}
        title={title ?? selected?.label ?? placeholder}
        onClick={() => { if (open) { setOpen(false); setQuery('') } else openMenu() }}
      >
        <span className={`db-arena-select-value${selected === undefined ? ' is-placeholder' : ''}`}>{selected?.label ?? placeholder}</span>
        <CaretIcon open={open} />
      </button>
      {open ? (
        <div className="db-arena-select-popover">
          {searchable ? (
            <div className="db-arena-select-search">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={query}
                placeholder={searchPlaceholder}
                aria-label={`${ariaLabel}：搜索选项`}
                role="combobox"
                aria-expanded="true"
                aria-controls={menuId}
                aria-activedescendant={activeId}
                autoComplete="off"
                spellCheck={false}
                onChange={event => onSearch(event.target.value)}
              />
            </div>
          ) : null}
          <div className="db-arena-select-menu" id={menuId} role="listbox" aria-label={ariaLabel}>
            {filtered.length === 0 ? (
              <div className="db-arena-select-empty">没有匹配的选项</div>
            ) : filteredGroups.map((group, groupIndex) => (
              <div key={`${group.label}-${groupIndex}`} className="db-arena-select-group" role="group" aria-label={group.label || undefined}>
                {group.label.length > 0 ? <div className="db-arena-select-group-label">{group.label}</div> : null}
                {group.options.map(option => {
                  const index = optionIndex.get(option) ?? 0
                  const isActive = index === active
                  return (
                    <button
                      key={option.value}
                      id={`${id}-opt-${index}`}
                      type="button"
                      role="option"
                      aria-selected={option.value === value}
                      disabled={option.disabled === true}
                      data-value={option.value}
                      className={`db-arena-select-option${isActive ? ' is-active' : ''}${option.value === value ? ' is-selected' : ''}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(option)}
                    >
                      <span className="db-arena-select-option-copy">
                        <span className="db-arena-select-option-label">{option.label}</span>
                        {option.note ? <span className="db-arena-select-option-note">{option.note}</span> : null}
                      </span>
                      {option.value === value ? (
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path d="m3 8.5 3.2 3.2L13 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

interface ArenaNumberProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  min: number
  max: number
  step?: number
  disabled?: boolean
  className?: string
  dataDb?: string
  autoFocus?: boolean
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
}

/** Numeric text input with a validation rail and its own -/+ steppers. */
export function ArenaNumber({
  value, onChange, ariaLabel, min, max, step = 1, disabled = false, className = '',
  dataDb, autoFocus = false, onKeyDown,
}: ArenaNumberProps) {
  const parsed = Number(value)
  const numeric = value.trim().length > 0 && Number.isFinite(parsed)
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  const adjust = (delta: number) => {
    if (disabled) return
    const base = numeric ? parsed : min
    onChange(String(clamp(base + delta)))
  }
  const atMin = numeric && parsed <= min
  const atMax = numeric && parsed >= max
  return (
    <span className={`db-arena-number${disabled ? ' is-disabled' : ''}${className.length > 0 ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="db-arena-number-step"
        tabIndex={-1}
        aria-label={`${ariaLabel}：减少 ${step}`}
        disabled={disabled || atMin}
        onClick={() => adjust(-step)}
      >−</button>
      <input
        className="db-arena-number-input"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        spellCheck={false}
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={numeric ? parsed : undefined}
        value={value}
        disabled={disabled}
        data-db={dataDb}
        autoFocus={autoFocus}
        onChange={event => {
          const raw = event.target.value
          if (/^\d*$/.test(raw)) onChange(raw)
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            adjust(event.key === 'ArrowUp' ? step : -step)
            return
          }
          onKeyDown?.(event)
        }}
      />
      <button
        type="button"
        className="db-arena-number-step"
        tabIndex={-1}
        aria-label={`${ariaLabel}：增加 ${step}`}
        disabled={disabled || atMax}
        onClick={() => adjust(step)}
      >+</button>
    </span>
  )
}

interface ArenaCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  ariaLabel: string
  disabled?: boolean
}

/** Native checkbox semantics with the arena's own visibly focusable mark. */
export function ArenaCheckbox({ checked, onChange, ariaLabel, disabled = false }: ArenaCheckboxProps) {
  return (
    <span className={`db-arena-check${checked ? ' is-checked' : ''}${disabled ? ' is-disabled' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={event => onChange(event.target.checked)}
      />
      <span className="db-arena-check-mark" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <path d="m3 8.3 3.1 3.2L13 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </span>
  )
}
