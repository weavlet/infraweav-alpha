// ---------------------------------------------------------------------------
// AWS Serverless (Lambda + API Gateway) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsServerlessConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { SERVERLESS_DEFAULTS } from './constants.js';

const awsServerlessModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const lambdaConfig = config as AwsServerlessConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = lambdaConfig.name;

      // --- IAM Role for Lambda ---
      const lambdaRole = new aws.iam.Role(`${namePrefix}-lambda-role`, {
        assumeRolePolicy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [{
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: { Service: 'lambda.amazonaws.com' },
          }],
        }),
        tags: { Name: `${namePrefix}-lambda-role`, ManagedBy: 'infraweav' },
      });

      // Attach basic execution policy (CloudWatch Logs)
      new aws.iam.RolePolicyAttachment(`${namePrefix}-lambda-basic`, {
        role: lambdaRole.name,
        policyArn: 'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole',
      });

      // --- Lambda Function ---
      const lambdaArgs: any = {
        role: lambdaRole.arn,
        runtime: lambdaConfig.runtime || SERVERLESS_DEFAULTS.runtime,
        handler: lambdaConfig.handler || SERVERLESS_DEFAULTS.handler,
        memorySize: lambdaConfig.memorySize ?? SERVERLESS_DEFAULTS.memorySize,
        timeout: lambdaConfig.timeout ?? SERVERLESS_DEFAULTS.timeout,
        tags: { Name: namePrefix, ManagedBy: 'infraweav' },
      };

      // Code source: S3 or inline placeholder
      if (lambdaConfig.codeS3Bucket && lambdaConfig.codeS3Key) {
        lambdaArgs.s3Bucket = lambdaConfig.codeS3Bucket;
        lambdaArgs.s3Key = lambdaConfig.codeS3Key;
      } else {
        // Provide a minimal inline zip placeholder.
        // In production, users should supply an S3 source.
        lambdaArgs.code = new pulumi.asset.AssetArchive({
          'index.js': new pulumi.asset.StringAsset(
            'exports.handler = async (event) => ({ statusCode: 200, body: JSON.stringify({ message: "Hello from InfraWeav" }) });',
          ),
        });
      }

      // Environment variables
      if (lambdaConfig.environment && Object.keys(lambdaConfig.environment).length > 0) {
        lambdaArgs.environment = { variables: lambdaConfig.environment };
      }

      const lambdaFn = new aws.lambda.Function(`${namePrefix}-fn`, lambdaArgs);

      // --- Function URL (simpler alternative to full API Gateway) ---
      const functionUrl = new aws.lambda.FunctionUrl(`${namePrefix}-fn-url`, {
        functionName: lambdaFn.name,
        authorizationType: 'NONE',
      });

      // --- API Gateway (REST) ---
      const api = new aws.apigateway.RestApi(`${namePrefix}-api`, {
        description: `API Gateway for ${namePrefix}`,
        tags: { Name: `${namePrefix}-api`, ManagedBy: 'infraweav' },
      });

      const resource = new aws.apigateway.Resource(`${namePrefix}-resource`, {
        restApi: api.id,
        parentId: api.rootResourceId,
        pathPart: '{proxy+}',
      });

      const method = new aws.apigateway.Method(`${namePrefix}-method`, {
        restApi: api.id,
        resourceId: resource.id,
        httpMethod: 'ANY',
        authorization: 'NONE',
      });

      const integration = new aws.apigateway.Integration(`${namePrefix}-integration`, {
        restApi: api.id,
        resourceId: resource.id,
        httpMethod: method.httpMethod,
        type: 'AWS_PROXY',
        integrationHttpMethod: 'POST',
        uri: lambdaFn.invokeArn,
      });

      // Permission for API Gateway to invoke Lambda
      new aws.lambda.Permission(`${namePrefix}-apigw-permission`, {
        action: 'lambda:InvokeFunction',
        function: lambdaFn.name,
        principal: 'apigateway.amazonaws.com',
        sourceArn: pulumi.interpolate`${api.executionArn}/*/*`,
      });

      // Deploy the API
      const deployment = new aws.apigateway.Deployment(`${namePrefix}-deployment`, {
        restApi: api.id,
      }, { dependsOn: [integration] });

      const stage = new aws.apigateway.Stage(`${namePrefix}-stage`, {
        restApi: api.id,
        deployment: deployment.id,
        stageName: 'prod',
        tags: { Name: `${namePrefix}-stage`, ManagedBy: 'infraweav' },
      });

      // --- Outputs ---
      return {
        functionName: lambdaFn.name,
        functionArn: lambdaFn.arn,
        functionUrl: functionUrl.functionUrl,
        apiGatewayId: api.id,
        apiGatewayUrl: pulumi.interpolate`${stage.invokeUrl}/`,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['functionArn']?.value as string ?? '',
      status: 'active',
      endpoints: {
        functionUrl: outputs['functionUrl']?.value as string ?? '',
        apiGatewayUrl: outputs['apiGatewayUrl']?.value as string ?? '',
      },
      providerMetadata: {
        functionName: outputs['functionName']?.value ?? '',
        apiGatewayId: outputs['apiGatewayId']?.value ?? '',
      },
    };
  },
};

export default awsServerlessModule;
