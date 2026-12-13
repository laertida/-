##
#  χφ
#
# @file
# @version 0.1
# end

export AWS_DEFAULT_PROFILE=personal
export AWS_PROFILE=personal
export AWS_REGION=us-east-1
export S3_BUCKET_NAME=lmnl.mx
export S3_BUCKET_PATH=canon/v.3/
export CLOUDFRONT_ID=E257DV79DABZ7A
export UPLOAD_URL=https://6sdm5qu3v6.execute-api.us-east-1.amazonaws.com/prod/upload-url


deploy: build copy rename clear-cache

dev:
	NEXT_PUBLIC_POSE_WS_URL=wss://bestia-canon.lmnl.mx \
	NEXT_PUBLIC_UPLOAD_URL=$(UPLOAD_URL) \
	yarn dev

build:
	@echo "iniciando build..."
	NEXT_PUBLIC_POSE_WS_URL=wss://bestia-canon.lmnl.mx \
	NEXT_PUBLIC_UPLOAD_URL=$(UPLOAD_URL) \
	yarn build

copy:
	@echo "copiando a S3"
	aws s3 sync ./out s3://${S3_BUCKET_NAME}/${S3_BUCKET_PATH}

rename: 
	@echo "renombrando en bucket..."
	./utils/s3_bulk_rename.sh

clear-cache:
	@echo "invalidando caché..."
	aws cloudfront create-invalidation --distribution-id ${CLOUDFRONT_ID} --paths "/*" --region ${AWS_REGION}
