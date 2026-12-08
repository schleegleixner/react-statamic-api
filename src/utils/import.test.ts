import { describe, expect, it } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import { filterValidEntries, normalizeHeaders, readCSV } from './import'

describe('normalizeHeaders', () => {
  it('renames a known index column', () => {
    expect(normalizeHeaders([{ Wert: 1, Jahr: 2020 }])).toEqual([
      { Wert: 1, INDEX: 2020 },
    ])
  })

  it('uses the first column when no index column exists', () => {
    expect(normalizeHeaders([{ Monat: 'Jan', Wert: 1 }])).toEqual([
      { INDEX: 'Jan', Wert: 1 },
    ])
  })
})

describe('filterValidEntries', () => {
  it('converts numbers, drops private columns and empty rows', () => {
    expect(
      filterValidEntries([
        { INDEX: '2020', Wert: '1.234,5', Label: ' a\r\nb ', _intern: 'x' },
        { INDEX: '2021', Wert: '', Label: '' },
        { INDEX: '', Wert: '3', Label: 'c' },
      ]),
    ).toEqual([{ INDEX: 2020, Wert: 1234.5, Label: 'a b' }])
  })

  it('keeps a non-numeric index as it is', () => {
    expect(filterValidEntries([{ INDEX: 'Jan', Wert: '1' }])).toEqual([
      { INDEX: 'Jan', Wert: 1 },
    ])
  })
})

describe('readCSV', () => {
  const cache = useTemporaryCache()

  it('skips comments, quoted lines and empty rows', () => {
    const file_path = cache.write(
      'default/source/data.csv',
      [
        '# Quelle: Statistikamt',
        '"Titelzeile"',
        'JAHR;Wert;Anteil',
        '2020;1.000;12,5 %',
        ';;',
        '',
        '2021;2.000;13 %',
      ].join('\n'),
    )

    expect(readCSV(file_path)).toEqual([
      { INDEX: 2020, Wert: 1000, Anteil: 12.5 },
      { INDEX: 2021, Wert: 2000, Anteil: 13 },
    ])
  })
})
