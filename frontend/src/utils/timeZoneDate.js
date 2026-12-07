function dateParts(date, timeZone, includeSeconds = false) {
  const options = {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }
  if (includeSeconds) options.second = '2-digit'

  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', options)
      .formatToParts(date)
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, Number(value)]),
  )
}

export function formatDateTimeForZone(value, timeZone) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const parts = dateParts(date, timeZone)
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`
}

export function dateTimeInZoneToIso(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Enter a valid campaign date and time.')

  const [, year, month, day, hour, minute] = match.map(Number)
  const targetTime = Date.UTC(year, month - 1, day, hour, minute)
  let timestamp = targetTime

  for (let iteration = 0; iteration < 4; iteration += 1) {
    const parts = dateParts(new Date(timestamp), timeZone, true)
    const observedTime = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    )
    const adjustment = targetTime - observedTime
    timestamp += adjustment
    if (adjustment === 0) return new Date(timestamp).toISOString()
  }

  const normalized = formatDateTimeForZone(new Date(timestamp), timeZone)
  if (normalized !== value) {
    throw new Error('This local time does not exist in the selected time zone.')
  }
  return new Date(timestamp).toISOString()
}
