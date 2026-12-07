function Banner({ image, alt, href, label, variant = '', loading = 'lazy' }) {
  const content = (
    <img className="banner-image" src={image} alt={alt} loading={loading} />
  )

  if (!href) {
    return <div className={`banner ${variant}`}>{content}</div>
  }

  return (
    <a className={`banner ${variant}`} href={href} aria-label={label}>
      {content}
    </a>
  )
}

export default Banner
