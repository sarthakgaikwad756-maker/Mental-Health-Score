import joblib
import pandas as pd 
from fastapi import FastAPI  
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel,Field  # Pydantic is a Python library used to validate and structure data
from typing import Literal  # for custom data types

model=joblib.load("Mental_Health_Model.pkl")


app=FastAPI() # Crete the object


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)


top_countries = ['Other','India','Canada','USA','Australia','UK','Germany','Mexico','Turkey','France']
# A first create the Pydantic Model   
class MentalHealthInput(BaseModel):  # if data is Correct then run 
    age: int =Field(...,ge=10,le=120,)
    Gender: Literal['Male','Female']
    Country: str
    Academic_Level: Literal['Undergraduate', 'Graduate', 'High School']  # only this possible input
    Most_Used_Platform: Literal[ 'Facebook',  'LinkedIn', 'Instagram',  'Snapchat',   'Twitter',   'YouTube',
    'TikTok',      'LINE', 'KakaoTalk', 'VKontakte',  'WhatsApp',    'WeChat']
    Purpose_Of_Use: Literal['Networking', 'Education', 'Entertainment', 'News']
    Avg_Daily_Usage_Hours: float =Field(...,ge=0,le=24)  #... Means imp field and compulsory to filled 
    Daily_Unlocks: int =Field(...,ge=0)
    Study_Hours: float =Field(...,ge=0,le=24)
    Physical_Activity_Hours: float =Field(...,ge=0,le=24)
    Sleep_Hours_Per_Night: float =Field(...,ge=0,le=24)
    Stress_Level: Literal['Medium', 'Low', 'Very High', 'High']

# Response Body 
class PredictionResponse(BaseModel):  # Then This clas validate The score
    Predicted_Mental_health_score:float
    # 6.777 ->Float hai   
    # if Correct then response_Mode Will show This 6.77
 
@app.get('/') 
# The @ tells FastAPI:
# "When someone visits /, execute the greet() function."
def greet():
    return f"Welcome to Sarthak World"



@app.post('/predict',response_model=PredictionResponse)  # then it give 6.77  # after Calculate the Score goes in This class 
# data is object of MentalHealthInput class
def predict(data:MentalHealthInput):  # first user send data  and data is  Go this class  Then Check And validate  if true   then given to you  
    country_group = data.Country if data.Country in top_countries else 'Other'
    dict={ 
        'Age':data.age,
        'Gender':data.Gender,
        'Country':data.Country,
        'Academic_Level':data.Academic_Level,
        'Most_Used_Platform':data.Most_Used_Platform,
        'Purpose_Of_Use':data.Purpose_Of_Use,
        'Avg_Daily_Usage_Hours':data.Avg_Daily_Usage_Hours,
        'Daily_Unlocks':data.Daily_Unlocks,
        'Study_Hours':data.Study_Hours,
        'Physical_Activity_Hours':data.Physical_Activity_Hours,
        'Sleep_Hours_Per_Night':data.Sleep_Hours_Per_Night,
        'Stress_Level':data.Stress_Level,
        'Grouped_country':country_group
    } 

# yes — the column names must match the model's expected column names exactly, including:

# uppercase/lowercase
# spelling
# underscores

    # [] Means this is A Single Row
    input_data=pd.DataFrame([dict])  #  user input convert into  the data frame give it To the model for prediction

     # model predict the data 
    prediction=model.predict(input_data)[0]  # 6.777

# this 6.77  Scoret Send  to the  predictionResponse class ke variable Predicted_Mental_health_score ke pass me
    return PredictionResponse(Predicted_Mental_health_score=round(float(prediction),2)) 