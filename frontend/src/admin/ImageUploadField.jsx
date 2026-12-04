import { useEffect, useId, useRef, useState } from 'react'
import { ImagePlus, Star, Trash2 } from 'lucide-react'
import { resolveMediaUrl } from '../services/api.js'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const MAX_UPLOAD_FILES = 10
const MAX_IMAGES = 20
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function createImageId() {
  return crypto.randomUUID()
}

function revokePreview(image) {
  if (image.file && image.previewUrl) URL.revokeObjectURL(image.previewUrl)
}

function ImageUploadField({
  label,
  images,
  onFilesChange,
  onRemoveImage,
  primaryImageId,
  onPrimaryChange,
  multiple = true,
  disabled = false,
}) {
  const inputId = useId()
  const [error, setError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const imagesRef = useRef(images)

  useEffect(() => {
    imagesRef.current = images
  }, [images])

  useEffect(
    () => () => {
      imagesRef.current.forEach(revokePreview)
    },
    [],
  )

  function addFiles(fileList) {
    if (disabled) return
    const files = Array.from(fileList)
    if (!files.length) return

    if (!multiple && files.length > 1) {
      setError('Choose one category image at a time.')
      return
    }
    if (files.some((file) => !ACCEPTED_TYPES.has(file.type))) {
      setError('Choose JPG, JPEG, PNG, or WEBP images only.')
      return
    }
    if (files.some((file) => file.size > MAX_FILE_SIZE)) {
      setError('Each image must be 5 MB or smaller.')
      return
    }

    const existingFiles = images.filter((image) => image.file)
    if (multiple && existingFiles.length + files.length > MAX_UPLOAD_FILES) {
      setError(`Upload no more than ${MAX_UPLOAD_FILES} files at a time.`)
      return
    }
    if (multiple && images.length + files.length > MAX_IMAGES) {
      setError(`A product can have no more than ${MAX_IMAGES} images.`)
      return
    }

    const newFiles = files.map((file) => ({
      id: createImageId(),
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    if (!multiple) {
      images.forEach(revokePreview)
      onFilesChange(newFiles)
      onPrimaryChange?.(newFiles[0]?.id || '')
    } else {
      onFilesChange([...existingFiles, ...newFiles])
      if (!primaryImageId && newFiles.length) onPrimaryChange?.(newFiles[0].id)
    }
    setError('')
  }

  function removeImage(image) {
    const remaining = images.filter((entry) => entry.id !== image.id)
    revokePreview(image)
    onRemoveImage(image)
    if (primaryImageId === image.id) {
      onPrimaryChange?.(remaining[0]?.id || '')
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    addFiles(event.dataTransfer.files)
  }

  return (
    <div className="admin-image-upload">
      {label && <p className="admin-image-upload-label">{label}</p>}
      <div
        className={`admin-image-dropzone${isDragging ? ' is-dragging' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <ImagePlus size={20} aria-hidden="true" />
        <span>Drag images here or</span>
        <label className="admin-image-browse" htmlFor={inputId}>
          Browse files
        </label>
        <input
          id={inputId}
          className="admin-visually-hidden"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <small>JPG, PNG, WEBP · max 5 MB each</small>
      </div>
      {disabled && images.some((image) => image.file) && (
        <p className="admin-image-uploading" role="status">Uploading images and saving changes…</p>
      )}
      {images.length > 0 && (
        <div className="admin-image-preview-grid">
          {images.map((image, index) => (
            <div className="admin-image-preview" key={`${image.id}-${index}`}>
              <img
                src={resolveMediaUrl(image.previewUrl || image.url)}
                alt=""
                loading="lazy"
              />
              {multiple && (
                <label className="admin-image-primary">
                  <input
                    type="radio"
                    name={`${inputId}-primary`}
                    checked={primaryImageId === image.id}
                    onChange={() => onPrimaryChange?.(image.id)}
                    disabled={disabled}
                  />
                  <Star size={14} aria-hidden="true" />
                  Primary
                </label>
              )}
              <button
                className="admin-image-remove"
                type="button"
                onClick={() => removeImage(image)}
                aria-label={`Remove ${image.file?.name || 'image'}`}
                disabled={disabled}
              >
                <Trash2 size={15} />
              </button>
              {image.file && <small className="admin-image-pending">Uploads when saved</small>}
            </div>
          ))}
        </div>
      )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </div>
  )
}

export default ImageUploadField
