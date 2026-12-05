import { registerRoot } from 'remotion'
import { QuickTourComposition } from './QuickTour'
import { CinematicCompositions } from './cinematic/Cinematic'

function PromoCompositions() {
  return (
    <>
      <QuickTourComposition />
      <CinematicCompositions />
    </>
  )
}

registerRoot(PromoCompositions)
