"""Prove protected direct delivery using one small non-audio synthetic object.
Credentials are Railway variable references at runtime; never logged or persisted.
"""
import hashlib, os, time, urllib.error, urllib.request

def test_bucket():
    import boto3
    from botocore.config import Config
    assert os.environ.get('LIVR_HOMOLOGACAO_SINTETICA')=='true'
    endpoint=os.environ['LIVR_BUCKET_ENDPOINT'];bucket=os.environ['LIVR_BUCKET_NAME']
    client=boto3.client('s3',endpoint_url=endpoint,region_name=os.environ['LIVR_BUCKET_REGION'],aws_access_key_id=os.environ['LIVR_BUCKET_KEY'],aws_secret_access_key=os.environ['LIVR_BUCKET_SECRET'],config=Config(signature_version='s3v4',s3={'addressing_style':'virtual'},connect_timeout=8,read_timeout=10,retries={'max_attempts':1}))
    key='prova-sintetica/fixture.bin'; payload=(b'Fixture sintetico de transporte. Nada de material editorial ou audio real.\n'*900)[:65536]
    client.put_object(Bucket=bucket,Key=key,Body=payload,ContentType='application/octet-stream')
    signed=client.generate_presigned_url('get_object',Params={'Bucket':bucket,'Key':key},ExpiresIn=10)
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def get(url,headers=None):
        try:
            with op.open(urllib.request.Request(url,headers=headers or {}),timeout=12) as r:return r.status,r.read()
        except urllib.error.HTTPError as e:return e.code,e.read(1024)
    status,_=get(signed.split('?',1)[0]);assert status in (401,403,404),'unsigned denied'
    status,body=get(signed);assert status==200 and body==payload,'signed object integrity'
    status,body=get(signed,{'Range':'bytes=128-511'});assert status==206 and body==payload[128:512],'range delivery'
    time.sleep(11);status,_=get(signed); assert status in (400,401,403),'expired URL denied'
    return {'bucket_direct_delivery':'PASS','private_unsigned':'denied','signed_download':'byte_exact','range_request':'206','expired_link':'denied','fixture_bytes':len(payload),'synthetic_hash':hashlib.sha256(payload).hexdigest()}
