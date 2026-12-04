function Banner({ image, alt, href, label, variant = '' }) {
  const content = (
    <img className="banner-image" src={image} alt={alt} loading="lazy" />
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
