data "archive_file" "signer" {
  type        = "zip"
  source_file = "${path.module}/lambda/index.mjs"
  output_path = "${path.module}/.build/signer.zip"
}

data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "signer" {
  name               = "canon-upload-signer"
  assume_role_policy = data.aws_iam_policy_document.assume.json
}

data "aws_iam_policy_document" "signer" {
  # Mínimo privilegio: sólo escribir bajo capturas/. Sin lectura ni listado.
  statement {
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.capturas.arn}/capturas/*"]
  }
  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.signer.arn}:*"]
  }
}

resource "aws_iam_role_policy" "signer" {
  role   = aws_iam_role.signer.id
  policy = data.aws_iam_policy_document.signer.json
}

resource "aws_cloudwatch_log_group" "signer" {
  name              = "/aws/lambda/canon-upload-signer"
  retention_in_days = 30
}

resource "aws_lambda_function" "signer" {
  function_name                  = "canon-upload-signer"
  role                           = aws_iam_role.signer.arn
  runtime                        = "nodejs22.x"
  handler                        = "index.handler"
  filename                       = data.archive_file.signer.output_path
  source_code_hash               = data.archive_file.signer.output_base64sha256
  timeout                        = 5
  memory_size                    = 128
  reserved_concurrent_executions = var.lambda_max_concurrency

  environment {
    variables = {
      BUCKET          = aws_s3_bucket.capturas.id
      ALLOWED_ORIGINS = jsonencode(var.allowed_origins)
      MAX_SVG_BYTES   = tostring(var.max_svg_bytes)
    }
  }

  depends_on = [aws_cloudwatch_log_group.signer]
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowApiGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.signer.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.upload.execution_arn}/*/*"
}
