import Div100vh from 'react-div-100vh'
import { useLocation, useNavigate } from 'react-router-dom'

import { GAME_TITLE } from '../constants/strings'

// shown for any URL that has no page (path="*" in index.tsx)
export const NotFound = () => {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return (
    <Div100vh>
      <div className="mode-title-screen">
        <h1>{GAME_TITLE}</h1>
        <p className="not-found-code">404</p>
        <p>
          There is no page at <strong>{pathname}</strong>
        </p>
        <button type="button" onClick={() => navigate('/')}>
          Back to Title
        </button>
      </div>
    </Div100vh>
  )
}
