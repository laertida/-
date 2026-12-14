terraform {
  required_version = ">= 1.5"
  required_providers {
    aws     = { source = "hashicorp/aws", version = "~> 6.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.0" }
  }
}

provider "aws" {
  region  = var.region
  profile = var.profile
}

data "aws_caller_identity" "current" {}

locals {
  bucket_name = "canon-capturas-${data.aws_caller_identity.current.account_id}"
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "profile" {
  type    = string
  default = "personal"
}

# Orígenes que pueden pedir URLs de subida (CORS de la API y del bucket).
# Quita localhost cuando termines de probar.
variable "allowed_origins" {
  type    = list(string)
  default = ["https://lmnl.mx", "http://localhost:3000"]
}

variable "max_svg_bytes" {
  type    = number
  default = 3 * 1024 * 1024
}

# Peticiones permitidas por IP en 5 minutos al endpoint de firma.
variable "rate_limit_per_5min" {
  type    = number
  default = 30
}

# Tope de ejecuciones simultáneas de la Lambda (limita costo en el peor caso).
variable "lambda_max_concurrency" {
  type    = number
  default = 5
}

# Si se define, crea un presupuesto mensual con alerta por correo.
variable "alert_email" {
  type    = string
  default = ""
}

variable "monthly_budget_usd" {
  type    = number
  default = 5
}

output "upload_url" {
  description = "Valor para NEXT_PUBLIC_UPLOAD_URL"
  value       = "${aws_api_gateway_stage.prod.invoke_url}/upload-url"
}

output "bucket" {
  value = aws_s3_bucket.capturas.id
}
