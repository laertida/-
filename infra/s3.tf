resource "aws_s3_bucket" "capturas" {
  bucket = local.bucket_name
}

resource "aws_s3_bucket_public_access_block" "capturas" {
  bucket                  = aws_s3_bucket.capturas.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "capturas" {
  bucket = aws_s3_bucket.capturas.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "capturas" {
  bucket = aws_s3_bucket.capturas.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Sólo HTTPS.
data "aws_iam_policy_document" "capturas" {
  statement {
    sid       = "DenyInsecureTransport"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [aws_s3_bucket.capturas.arn, "${aws_s3_bucket.capturas.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "capturas" {
  bucket     = aws_s3_bucket.capturas.id
  policy     = data.aws_iam_policy_document.capturas.json
  depends_on = [aws_s3_bucket_public_access_block.capturas]
}

# El navegador sube con POST directo a S3.
resource "aws_s3_bucket_cors_configuration" "capturas" {
  bucket = aws_s3_bucket.capturas.id
  cors_rule {
    allowed_methods = ["POST"]
    allowed_origins = var.allowed_origins
    allowed_headers = ["*"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "capturas" {
  bucket = aws_s3_bucket.capturas.id
  rule {
    id     = "abort-incomplete-multipart"
    status = "Enabled"
    filter {}
    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }
}
