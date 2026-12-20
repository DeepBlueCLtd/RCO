import type React from 'react'

const Footer = (): React.ReactElement => {
  // set by vite.config.mts at build time
  const buildDate = VAL_BUILD_DATE
  const trimmedAppBuildDate = `Build Date: ${buildDate.substring(
    0,
    buildDate.length - 3
  )}`

  return (
    <div
      style={{
        position: 'absolute',
        width: '100%',
        bottom: '0',
        zIndex: '20',
        left: '0',
        padding: '5px',
        backgroundColor: '#1F3860'
      }}>
      <span style={{ color: 'white', textAlign: 'left', marginLeft: '5px' }}>
        {trimmedAppBuildDate}
      </span>
    </div>
  )
}

export default Footer
