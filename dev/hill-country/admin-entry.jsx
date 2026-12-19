import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import GolfArcade from '@/components/hillCountry/GolfArcade'
import '@/lib/arcade/arcade.css'

createRoot(document.getElementById('root')).render(
  <StrictMode><MemoryRouter><GolfArcade userId="fixture" /></MemoryRouter></StrictMode>
)
