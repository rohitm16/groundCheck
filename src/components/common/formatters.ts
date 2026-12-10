import { BENCHMARK_CATEGORIES, type BenchmarkCategory } from '../../types';

export function getCategoryLabel(category: BenchmarkCategory): string {
  return BENCHMARK_CATEGORIES.find((c) => c.id === category)?.label ?? category;
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return 'N/A';
  }
  return `${Math.round(value * 100)}%`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
