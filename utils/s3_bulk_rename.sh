#!/bin/bash

echo -e "I will rename...\n"

find ./out -type f -name "*.html" -not -name "index.html" >files.txt

aws s3 mv s3://${S3_BUCKET_NAME}/${S3_BUCKET_PATH}index.html s3://${S3_BUCKET_NAME}/${S3_BUCKET_PATH%?}
cat files.txt | while read line || [[ -n $line ]]; do
    aws_path=${line:6}
    aws_new_path=${aws_path%.*}
    aws s3 mv s3://${S3_BUCKET_NAME}/${S3_BUCKET_PATH}$aws_path s3://${S3_BUCKET_NAME}/${S3_BUCKET_PATH}$aws_new_path
done
