import { lazy, Suspense } from 'react'
import { Skeleton } from '../ui/Skeleton'

// Recharts fica num chunk à parte: a página aparece já e o gráfico entra quando chegar.
const TrendChartLazy = lazy(() => import('./TrendChart'))
const ProfileRadarLazy = lazy(() => import('./ProfileRadar'))
const ScoreBarsLazy = lazy(() => import('./ScoreBars'))
const LinesChartLazy = lazy(() => import('./LinesChart'))

const withFallback = (Comp) =>
  function LazyChart(props) {
    return (
      <Suspense fallback={<Skeleton className="h-full w-full" />}>
        <Comp {...props} />
      </Suspense>
    )
  }

export const TrendChart = withFallback(TrendChartLazy)
export const ProfileRadar = withFallback(ProfileRadarLazy)
export const ScoreBars = withFallback(ScoreBarsLazy)
export const LinesChart = withFallback(LinesChartLazy)
